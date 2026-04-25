require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { spawn } = require('child_process');
const { createProxyMiddleware } = require('http-proxy-middleware');
const bodyParser = require('body-parser');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const app = express();

// Use the Cloud provider's Port, or fallback to 3000 locally
const PORT = process.env.PORT || 3000;

// SESSION & PASSPORT SETUP
// CRITICAL FOR RENDER/VERCEL: Trusts the proxy so secure cookies work
app.set('trust proxy', 1);

app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback_secret',
    resave: false,
    saveUninitialized: true,
    cookie: {
        // Secure cookies require HTTPS (True in production, False on local PC)
        secure: process.env.NODE_ENV === 'production', 
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

app.use(passport.initialize());
app.use(passport.session());

// GOOGLE STRATEGY CONFIGURATION ---
// Dynamically switch between Render URL and Localhost
const callbackUrl = process.env.GOOGLE_CALLBACK_URL || "http://localhost:3000/auth/google/callback";

passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: callbackUrl
  },
  function(accessToken, refreshToken, profile, done) {
    const user = {
        name: profile.displayName,
        email: profile.emails[0].value,
        photo: profile.photos[0].value
    };
    return done(null, user);
  }
));

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

// MIDDLEWARE
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// GOOGLE AUTH ROUTES

// Trigger Google Login
app.get('/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

// Callback URL
app.get('/auth/google/callback', 
  passport.authenticate('google', { failureRedirect: '/' }),
  (req, res) => {
    res.redirect('/?login=success');
  }
);

// Get Current User Info
app.get('/api/user/me', (req, res) => {
    if (req.isAuthenticated()) {
        res.json({ loggedIn: true, user: req.user });
    } else {
        res.json({ loggedIn: false });
    }
});

// Logout
app.get('/auth/logout', (req, res, next) => {
    req.logout((err) => {
        if (err) { return next(err); }
        res.redirect('/');
    });
});

// PYTHON ML STARTUP (Keep this!) 
let pythonProcess;
function startPythonService() {
    try {
        const cmd = process.platform === "win32" ? "python" : "python3";
        console.log("🐍 Attempting to start Python ML Engine...");
        pythonProcess = spawn(cmd, ['./analytics/app.py']);
        
        // Safeguard: If Python fails in cloud environments, it won't crash Node.js
        pythonProcess.on('error', (err) => {
            console.error("⚠️ Python Engine Error. Check if Python is installed in this environment:", err.message);
        });
    } catch (err) {
        console.error("⚠️ Failed to boot Python service:", err);
    }
}
startPythonService();

// DATA ROUTES
const employees = [
    { id: 101, name: "Alice Johnson", role: "UI Designer", taskCount: 3 },
    { id: 102, name: "Bob Smith", role: "Backend Dev", taskCount: 8 },
    { id: 103, name: "Charlie Davis", role: "Product Manager", taskCount: 5 },
    { id: 104, name: "Diana Prince", role: "Data Analyst", taskCount: 12 },
    { id: 105, name: "Evan Wright", role: "DevOps", taskCount: 6 }
];

app.get('/api/status', (req, res) => {
    const analyzed = employees.map(e => ({ ...e, isOverloaded: e.taskCount > 6 }));
    res.json(analyzed);
});

// Forward ML requests
app.use('/api/ml', createProxyMiddleware({ 
    target: 'http://127.0.0.1:5000', 
    changeOrigin: true, 
    pathRewrite: { '^/api/ml': '' },
    onError: (err, req, res) => {
        console.error("Proxy Error to Python:", err.message);
        res.status(502).json({ error: "ML Engine is currently booting or unavailable." });
    }
}));

const server = app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🌍 Active OAuth Callback: ${callbackUrl}`);
});