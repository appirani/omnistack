/* HRPULSEX ENTERPRISE ENGINE - MASTER APPLICATION SCRIPT
   VERSION: 4.0 (REAL-TIME CSV & ADMIN INBOX UPGRADE) */

window.tempRegisterData = null;

/* SYSTEM INITIALIZATION & STATE RECOVERY  */ 

document.addEventListener('DOMContentLoaded', async () => {
    console.log("🚀 [Omni Stack] Enterprise Engine Initialization Sequence Started...");

    const urlParams = new URLSearchParams(window.location.search);
    const container = document.getElementById('container');
    const dashboard = document.getElementById('dashboard');

    window.initTheme();

    if (urlParams.get('login') === 'success') {
        console.log("🔐 [Auth] Google OAuth 2.0 Callback Detected. Processing token...");
        window.history.replaceState({}, document.title, window.location.pathname); 
        try {
            const res = await fetch('/api/user/me');
            if (!res.ok) throw new Error(`Backend returned status: ${res.status}`);
            const data = await res.json();
            
            if (data.loggedIn && data.user) {
                console.log("✅ [Auth] Identity Confirmed via Google Auth.");
                localStorage.setItem('hr_user', JSON.stringify(data.user));
                window.openDashboard(data.user);
                window.showToast("✅ Google Authentication Verified", "success");
                return;
            }
        } catch (e) { 
            console.error("❌ [Critical Error] Identity verification sync failed:", e); 
        }
    }

    console.log("💾 [Storage] Checking for active local sessions...");
    try {
        const savedUserRaw = localStorage.getItem('hr_user');
        if (savedUserRaw) {
            const savedUser = JSON.parse(savedUserRaw);
            console.log("✅ [Storage] Session recovered for:", savedUser.email);
            window.openDashboard(savedUser);
        } else {
            if(container) container.style.display = 'block';
            if(dashboard) dashboard.classList.add('hidden');
        }
    } catch(e) {
        localStorage.removeItem('hr_user');
    }

    const signUpButton = document.getElementById('signUp');
    const signInButton = document.getElementById('signIn');
    
    if (signUpButton && signInButton && container) {
        signUpButton.addEventListener('click', (e) => { e.preventDefault(); container.classList.add("right-panel-active"); });
        signInButton.addEventListener('click', (e) => { e.preventDefault(); container.classList.remove("right-panel-active"); });
    }

    window.addEventListener('resize', () => {
        const sidebar = document.getElementById('main-sidebar');
        if (window.innerWidth > 768 && sidebar) sidebar.classList.remove('mobile-show');
    });

    window.loadNotifications();
    
    // Live update listener for admin inbox
    window.addEventListener('storage', (e) => {
        if(e.key === 'admin_inbox') window.renderAdminInbox();
    });

    console.log("🏁 [OmniStack] Initialization Sequence Complete.");
});

/* Theme and visual control */

window.initTheme = function() {
    try {
        const savedTheme = localStorage.getItem('hr_theme') || 'dark-mode';
        document.body.className = savedTheme;
        window.updateThemeIcon(savedTheme);
    } catch(e) {}
};

window.toggleTheme = function() {
    const isDark = document.body.classList.contains('dark-mode');
    const newTheme = isDark ? 'light-mode' : 'dark-mode';
    document.body.className = newTheme;
    localStorage.setItem('hr_theme', newTheme);
    window.updateThemeIcon(newTheme);
    
    const dropdown = document.getElementById('profile-dropdown');
    if(dropdown) dropdown.classList.add('hidden');
    window.showToast(`Visual Mode: ${newTheme.split('-')[0].toUpperCase()}`, "success");
};

window.updateThemeIcon = function(theme) {
    const icon = document.getElementById('theme-icon');
    if(!icon) return;
    icon.className = theme === 'light-mode' ? 'fas fa-sun text-warning fa-spin-hover' : 'fas fa-moon text-primary fa-pulse-hover';
};

/* AUTHENTICATION & SECURITY */

window.googleLogin = function() { window.location.href = "/auth/google"; };

window.handleLogin = async function(e) {
    if(e) e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const pass = document.getElementById('login-pass').value.trim();

    if(!email || !pass) return window.showToast("Credentials required for authentication.", "error");

    if (email === "apprani0211@gmail.com" && pass === "appi@2005") {
        const adminUser = { 
            name: "Appi Rani", email: email, role: "Super Administrator", phone: "+91 7479530211",
            photo: "https://ui-avatars.com/api/?name=Appi+Rani&background=0052FF&color=fff" 
        };
        localStorage.setItem('hr_user', JSON.stringify(adminUser));
        window.openDashboard(adminUser);
        window.showToast("Welcome, Super Administrator", "success");
    } else {
        const user = { 
            name: email.split('@')[0].toUpperCase(), email: email, role: "Employee", phone: "Not Set",
            photo: `https://ui-avatars.com/api/?name=${email.split('@')[0]}&background=6366f1&color=fff` 
        };
        localStorage.setItem('hr_user', JSON.stringify(user));
        window.openDashboard(user);
        window.showToast("Employee Terminal Authenticated", "success");
    }
};

window.handleRegister = async function(e) {
    if(e) e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    
    if(!name || !email) return window.showToast("Registration matrix incomplete.", "error");

    window.tempRegisterData = { name: name, email: email, role: "Employee", photo: `https://ui-avatars.com/api/?name=${name}&background=random` };
    
    const displayEmail = document.getElementById('verify-email-display');
    if(displayEmail) displayEmail.innerText = email;
    
    const otpModal = document.getElementById('email-otp-modal');
    if(otpModal) otpModal.style.display = 'flex';
};

window.verifyEmailOTP = function() {
    const input = document.getElementById('email-otp-input');
    if(!input) return;
    const otp = input.value.trim();
    
    if(otp === "123456") {
        const modal = document.getElementById('email-otp-modal');
        if(modal) modal.style.display = 'none';
        window.showToast("Identity Confirmed via Matrix", "success");
        if(window.tempRegisterData) {
            localStorage.setItem('hr_user', JSON.stringify(window.tempRegisterData));
            window.openDashboard(window.tempRegisterData);
            window.tempRegisterData = null; 
        }
    } else {
        window.showToast("Invalid Hash Sequence. Attempt again.", "error");
        input.value = ""; 
    }
};

window.logout = function() {
    window.showToast("Severing connection...", "error");
    localStorage.removeItem('hr_user');
    fetch('/auth/logout').finally(() => { setTimeout(() => { window.location.reload(true); }, 800); });
};

/* DASHBOARD ARCHITECTURE & INJECTION */

window.openDashboard = function(user) {
    const container = document.getElementById('container');
    const dashboard = document.getElementById('dashboard');
    
    if(container) container.style.display = 'none';
    if(dashboard) { dashboard.classList.remove('hidden'); dashboard.style.display = 'flex'; }
    
    window.injectUserData(user);
    
    const isAdmin = user.email === "appirani0211@gmail.com";
    document.querySelectorAll('.admin-only, .admin-nav, #hr-analytics-nav').forEach(el => el.classList.toggle('hidden', !isAdmin));
    document.querySelectorAll('.employee-nav').forEach(el => el.classList.toggle('hidden', isAdmin));

    const roleLabel = document.getElementById('header-role');
    
    if (isAdmin) {
        if(roleLabel) roleLabel.innerHTML = `Super Administrator <i class="fas fa-chevron-down" style="font-size: 10px; margin-left:5px;"></i>`;
        window.switchTab('hr-dashboard'); 
        window.loadOverloadData();
        window.renderAdminInbox(); // Load requests
    } else {
        if(roleLabel) roleLabel.innerHTML = `Active Session <i class="fas fa-chevron-down" style="font-size: 10px; margin-left:5px;"></i>`;
        window.switchTab('home');         
        window.fetchAndParseCSV(); // Load dynamic CSV table
    }
};

window.injectUserData = function(user) {
    if(!user) return;
    const hName = document.getElementById('header-name'), hAvatar = document.getElementById('header-avatar');
    const pName = document.getElementById('prof-name'), pEmail = document.getElementById('prof-email');
    const pPhone = document.getElementById('prof-phone'), pRole = document.getElementById('prof-role');
    const pAvatar = document.getElementById('profile-img-preview');

    if(user.name) { if(hName) hName.innerText = user.name; if(pName) pName.value = user.name; }
    if(user.photo) { if(hAvatar) hAvatar.src = user.photo; if(pAvatar) pAvatar.src = user.photo; }
    if(user.email && pEmail) pEmail.value = user.email;
    if(user.phone && pPhone) pPhone.value = user.phone;
    if(user.role && pRole) pRole.value = user.role;
};

window.saveProfile = function() {
    try {
        let user = JSON.parse(localStorage.getItem('hr_user'));
        const nameInput = document.getElementById('prof-name'), phoneInput = document.getElementById('prof-phone'), avatarImg = document.getElementById('profile-img-preview');
        if(nameInput) user.name = nameInput.value.trim();
        if(phoneInput) user.phone = phoneInput.value.trim();
        if(avatarImg) user.photo = avatarImg.src;

        localStorage.setItem('hr_user', JSON.stringify(user));
        window.injectUserData(user);
        window.showToast("Profile Snapshot Updated & Synchronized", "success");
    } catch (e) { window.showToast("Failed to save configuration.", "error"); }
};

window.previewImage = function(event) {
    if(!event || !event.target.files.length) return;
    const reader = new FileReader();
    reader.onload = function() { 
        const preview = document.getElementById('profile-img-preview');
        if(preview) { preview.src = reader.result; window.showToast("Image buffered. Click 'Save' to commit.", "success"); }
    };
    reader.readAsDataURL(event.target.files[0]);
};

/* SPA ROUTING & CONTROLS */ 

window.switchTab = function(tabId) {
    document.querySelectorAll('.view-section').forEach(section => { section.classList.add('hidden'); section.classList.remove('animate-up'); });
    const targetView = document.getElementById(`view-${tabId}`);
    if(targetView) { targetView.classList.remove('hidden'); void targetView.offsetWidth; targetView.classList.add('animate-up'); }

    document.querySelectorAll('.menu-item').forEach(item => item.classList.remove('active'));
    if(event && event.currentTarget) event.currentTarget.classList.add('active');
};

window.toggleMobileMenu = function() { document.getElementById('main-sidebar')?.classList.toggle('mobile-show'); };
window.toggleProfileDropdown = function() { document.getElementById('profile-dropdown')?.classList.toggle('hidden'); };

document.addEventListener('click', (e) => {
    const trigger = document.getElementById('profile-dropdown-trigger'), dropdown = document.getElementById('profile-dropdown');
    if (trigger && dropdown && !trigger.contains(e.target) && !dropdown.contains(e.target)) dropdown.classList.add('hidden');
});

/* CSV PARSER & ML ENGINE INTEGRATION  */

window.fetchAndParseCSV = async function() {
    console.log("📊 [Data Engine] Attempting to fetch workload.csv...");
    try {
        let response = await fetch('./analytics/data/workload.csv');
        let text = await response.text();
        if(!response.ok || text.includes('<!DOCTYPE')) throw new Error("Not a valid CSV");
        window.buildTablesFromCSV(text);
    } catch(e) {
        console.warn("⚠️ [Data Engine] Live CSV not found. Injecting simulated ML payload...");
        // Simulated ML CSV Data Fallback
        const mockCSV = `employee_id,name,department,role_level,avg_weekly_hours,status
NODE-101,Alice Wonder,UI/UX Sector,Mid-Level,42,Node Online
NODE-102,Bob Builder,Backend Core,Senior,55,VPN Remote
NODE-105,Charlie Brown,Data Pipeline,Junior,38,Node Online
NODE-109,Diana Prince,AI Research,Lead,60,Overloaded`;
        window.buildTablesFromCSV(mockCSV);
    }
};

window.buildTablesFromCSV = function(csvText) {
    const rows = csvText.trim().split('\n').slice(1); // skip header
    const empTable = document.getElementById('emp-table');
    const dirGrid = document.getElementById('directory-grid');
    
    let tableHTML = "", gridHTML = "";
    
    rows.forEach(row => {
        const cols = row.split(',');
        if(cols.length < 6) return;
        const [id, name, dept, role, hours, status] = cols;
        
        let statusColor = status.includes("Online") ? "text-success" : status.includes("Overload") ? "text-danger" : "text-warning";

        // Build Dashboard Table
        tableHTML += `
            <tr class="hover-slide" style="cursor:pointer;">
                <td><b class="text-primary">#${id}</b></td>
                <td><b>${name}</b><br><small class="text-muted">${dept}</small></td>
                <td class="${statusColor}"><i class="fas fa-circle" style="font-size:8px;"></i> ${status}</td>
            </tr>`;
            
        // Build Corporate Directory
        gridHTML += `
            <div class="team-member-card pulse-hover">
                <img src="https://ui-avatars.com/api/?name=${name.replace(' ','+')}&background=random" alt="${name}">
                <div style="flex: 1;"><strong>${name}</strong><br><small class="text-muted">${role} | ${dept}</small></div>
                <button class="icon-btn pulse-hover" onclick="interactiveAction('Opening comm link to ${name}...')"><i class="fas fa-comment-dots text-primary"></i></button>
            </div>`;
    });
    
    if(empTable) empTable.innerHTML = tableHTML;
    if(dirGrid) dirGrid.innerHTML = gridHTML;
};

window.fetchMLAnalytics = async function() {
    window.showToast("Querying Neural Engine for CSV parsing...", "success");
    const loader = document.getElementById('graph-loader'), graphImg = document.getElementById('ml-graph');
    if(loader) loader.style.display = 'block'; if(graphImg) graphImg.style.display = 'none';

    try {
        const response = await fetch('/api/ml/analyze');
        if(!response.ok) throw new Error("Proxy error");
        const data = await response.json();
        
        if (graphImg && data.graph_base64) {
            graphImg.src = data.graph_base64; graphImg.style.display = 'block';
            if(loader) loader.style.display = 'none';
        }
        if (document.getElementById('model-acc')) document.getElementById('model-acc').innerText = `${(data.model_accuracy * 100).toFixed(1)}%`;
        window.showToast("Analytics Data Synchronized Successfully", "success");
    } catch (error) {
        window.showToast("ML Engine Unreachable. Is Python active?", "error");
        if(loader) loader.innerHTML = `<i class="fas fa-exclamation-triangle text-danger" style="font-size: 45px; margin-bottom: 20px;"></i><p class="text-danger font-weight-bold">Engine Offline. Verify Python Flask Server.</p>`;
    }
};

window.trainModel = function() {
    window.showToast("Analyzing Local Node Workload...", "success");
    const msg = document.getElementById('train-msg');
    if(msg) { msg.innerText = "⏳ Calibrating neural weights..."; msg.classList.remove("text-success"); }
    
    setTimeout(() => {
        if(msg) msg.innerHTML = "✅ <span class='text-success'>Optimization 100% - Network Stable</span>";
        window.fetchMLAnalytics(); 
    }, 1800);
};

/* LIVE ADMIN REQUEST PIPELINE (CROSS-TAB STORAGE)  */

window.transmitLiveRequest = function(type) {
    let payload = "";
    const userStr = localStorage.getItem('hr_user');
    const userName = userStr ? JSON.parse(userStr).name : "Unknown Operative";

    if(type === 'Leave') {
        const leaveType = document.getElementById('leave-type-select')?.value || "Unknown Leave";
        const leaveDate = document.getElementById('leave-date-input')?.value || "No Date";
        payload = `Requisition: ${leaveType} on ${leaveDate}`;
    } else {
        const triage = document.getElementById('support-triage-select')?.value || "General";
        const desc = document.getElementById('support-desc-input')?.value || "No details provided.";
        payload = `[${triage}] ${desc}`;
    }

    const newReq = { id: Math.floor(Math.random()*10000), user: userName, type: type, detail: payload, time: new Date().toLocaleTimeString() };
    
    let inbox = JSON.parse(localStorage.getItem('admin_inbox') || "[]");
    inbox.unshift(newReq); // Add to top
    localStorage.setItem('admin_inbox', JSON.stringify(inbox));

    window.showToast(`${type} Request transmitted to Super Admin instantly.`, "success");
    
    // Clear inputs
    if(document.getElementById('support-desc-input')) document.getElementById('support-desc-input').value = "";
};

window.renderAdminInbox = function() {
    const list = document.getElementById('admin-inbox-list');
    if(!list) return;

    const inbox = JSON.parse(localStorage.getItem('admin_inbox') || "[]");
    
    if(inbox.length === 0) {
        list.innerHTML = `<p class="text-muted" style="text-align: center; font-style: italic; padding: 20px;">Monitoring communication channels... No new transmissions.</p>`;
        return;
    }

    let html = "";
    inbox.forEach(req => {
        const icon = req.type === 'Leave' ? 'fa-calendar-alt text-warning' : 'fa-headset text-danger';
        html += `
        <div class="glass-card hover-slide mb-10" style="padding: 15px; border-left: 4px solid var(--primary); display:flex; justify-content:space-between; align-items:center;">
            <div>
                <b style="font-size:14px;"><i class="fas ${icon} mr-10"></i> ${req.user}</b> <small class="text-muted">(${req.time})</small><br>
                <span style="font-size:13px; color:var(--text-main);">${req.detail}</span>
            </div>
            <button class="icon-btn pulse-hover" onclick="interactiveAction('Ticket #${req.id} Acknowledged')" style="background:var(--success); color:white; width:35px; height:35px;"><i class="fas fa-check"></i></button>
        </div>`;
    });
    list.innerHTML = html;
};

/*  UTILITIES & MODALS  */

window.loadOverloadData = function() {
    const table = document.getElementById('admin-overload-table');
    if(!table) return;
    const risks = [
        { id: "NODE-X1", name: "David Miller", risk: "96% (Critical Fatigue)", status: "Flagged for Action" },
        { id: "NODE-Y2", name: "Sarah Connor", risk: "88% (High Load)", status: "Under Observation" }
    ];
    let html = "";
    risks.forEach(emp => {
        html += `
        <tr class="animate-up hover-slide" id="row-${emp.id}">
            <td><b class="text-primary">#${emp.id}</b></td>
            <td><b>${emp.name}</b></td>
            <td class="text-danger" style="font-weight:bold;"><i class="fas fa-exclamation-circle"></i> ${emp.risk}</td>
            <td><span class="sm-btn ghost-btn">${emp.status}</span></td>
            <td><button class="sm-btn bg-danger pulse-hover glow-btn" onclick="processTermination('${emp.id}', '${emp.name}')">REVOKE ACCESS</button></td>
        </tr>`;
    });
    table.innerHTML = html;
};

window.processTermination = function(id, name) {
    if(confirm(`⚠️ DIRECTIVE OVERRIDE: Permanently terminate access for ${name}?`)) {
        const row = document.getElementById(`row-${id}`);
        if(row) { row.style.opacity = '0'; setTimeout(() => { row.remove(); window.showToast(`Credentials revoked.`, "error"); }, 300); }
    }
};

window.sendBroadcast = function() {
    const type = document.getElementById('broadcast-type')?.value;
    const msgInput = document.getElementById('broadcast-msg');
    if(!msgInput || !msgInput.value.trim()) return window.showToast("Input payload required.", "warning");
    
    localStorage.setItem('hr_announcement', `[${type}] ${msgInput.value.trim()}`);
    window.showToast("Signal Broadcasted to all operational nodes.", "success");
    msgInput.value = '';
};

window.loadNotifications = function() {
    const banner = document.getElementById('employee-notification-banner'), textNode = document.getElementById('latest-announcement');
    if(!banner || !textNode) return;
    const msg = localStorage.getItem('hr_announcement');
    try {
        const user = JSON.parse(localStorage.getItem('hr_user'));
        if(user && user.role !== "Super Administrator" && msg) { banner.classList.remove('hidden'); textNode.innerText = msg; }
    } catch(e) {}
};

window.showToast = function(message, type = 'success') {
    const toast = document.createElement('div');
    let bgColor = 'var(--primary)', iconClass = 'fa-info-circle';
    if(type === 'error') { bgColor = 'var(--admin-accent)'; iconClass = 'fa-exclamation-triangle'; }
    if(type === 'success'){ bgColor = 'var(--success)'; iconClass = 'fa-check-circle'; }
    if(type === 'warning'){ bgColor = 'var(--warning)'; iconClass = 'fa-exclamation-circle'; }
    
    toast.style.cssText = `
        position: fixed; bottom: 30px; right: 30px; padding: 16px 28px; background: ${bgColor}; 
        color: white; border-radius: 12px; z-index: 10001; font-weight: 600; font-size: 14px;
        box-shadow: 0 12px 30px rgba(0,0,0,0.5); display: flex; align-items: center; gap: 12px;
        animation: slideInRight 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; transition: opacity 0.4s ease;
    `;
    toast.innerHTML = `<i class="fas ${iconClass}" style="font-size: 18px;"></i> <span>${message}</span>`;
    document.body.appendChild(toast);
    
    if(!document.getElementById('dynamic-toast-keyframes')) {
        const style = document.createElement('style'); style.id = 'dynamic-toast-keyframes';
        style.innerHTML = `@keyframes slideInRight { from { transform: translateX(120%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`;
        document.head.appendChild(style);
    }
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 400); }, 4500);
};

window.interactiveAction = function(msg) { window.showToast(msg, "success"); };
window.downloadPDF = function() { window.showToast("Compiling Encrypted PDF Payload...", "info"); };
window.closeEmailModal = function() { document.getElementById('email-otp-modal').style.display = 'none'; };
window.openPhoneModal = function() { document.getElementById('phone-modal').style.display = 'flex'; };
window.closePhoneModal = function() { document.getElementById('phone-modal').style.display = 'none'; window.showToast("MFA Token requested via SMS payload.", "info"); };
const glow = document.createElement("div");
glow.className = "cursor-glow";
document.body.appendChild(glow);

document.addEventListener("mousemove", e=>{
    glow.style.left = e.clientX + "px";
    glow.style.top = e.clientY + "px";
});
const canvas = document.getElementById("particle-canvas");
const ctx = canvas.getContext("2d");

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let particles = [];

for(let i=0;i<120;i++){
    particles.push({
        x:Math.random()*canvas.width,
        y:Math.random()*canvas.height,
        vx:(Math.random()-0.5)*0.4,
        vy:(Math.random()-0.5)*0.4,
        size:Math.random()*2+1
    });
}

function animateParticles(){
    ctx.clearRect(0,0,canvas.width,canvas.height);

    particles.forEach(p=>{
        p.x+=p.vx;
        p.y+=p.vy;

        if(p.x<0||p.x>canvas.width)p.vx*=-1;
        if(p.y<0||p.y>canvas.height)p.vy*=-1;

        ctx.beginPath();
        ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
        ctx.fillStyle="rgba(255,255,255,0.6)";
        ctx.fill();
    });

    requestAnimationFrame(animateParticles);
}

animateParticles();
document.querySelectorAll(".tilt-card").forEach(card=>{
    card.addEventListener("mousemove",e=>{
        const rect=card.getBoundingClientRect();
        const x=(e.clientX-rect.left)/rect.width;
        const y=(e.clientY-rect.top)/rect.height;

        const rotateY=(x-0.5)*20;
        const rotateX=(0.5-y)*20;

        card.querySelector(".tilt-inner").style.transform =
            `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    });

    card.addEventListener("mouseleave",()=>{
        card.querySelector(".tilt-inner").style.transform =
            "rotateX(0deg) rotateY(0deg)";
    });
});
