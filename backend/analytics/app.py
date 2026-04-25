import pandas as pd
import matplotlib
# CRITICAL FIX: Set backend to Agg before importing pyplot to avoid GUI errors
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import io
import base64
import os
from flask import Flask, jsonify
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

# CRITICAL FIX: Prevent Matplotlib from opening a GUI window
plt.switch_backend('Agg')

app = Flask(__name__)

@app.route('/analyze', methods=['GET'])
def analyze_workload():
    try:
        # PATH FIX: Check both common paths to avoid FileNotFoundError
        path1 = './analytics/data/workload.csv'
        path2 = './data/workload.csv'
        csv_path = path1 if os.path.exists(path1) else path2
        # PATH FIX: Robust path resolution using absolute paths
        base_dir = os.path.dirname(os.path.abspath(__file__))
        
        # Check common locations for the dataset
        possible_paths = [
            os.path.join(base_dir, 'data', 'workload.csv'),
            os.path.join(base_dir, '..', 'data', 'workload.csv'),
            './analytics/data/workload.csv',
            './data/workload.csv'
        ]
        
        csv_path = None
        for path in possible_paths:
            if os.path.exists(path):
                csv_path = path
                break
        
        if not csv_path:
            raise FileNotFoundError("workload.csv not found in expected directories.")
        
        df = pd.read_csv(csv_path)
        
        # Ensure column names are lowercase to prevent key errors
        df.columns = [c.lower() for c in df.columns]
        # Ensure column names are lowercase and snake_case to prevent key errors
        df.columns = [c.lower().strip().replace(' ', '_') for c in df.columns]

        # Preserve original department names for visualization
        if 'department' in df.columns:
            df['department_original'] = df['department']

        le = LabelEncoder()
        df['attrition'] = le.fit_transform(df['attrition'])
        df['department'] = le.fit_transform(df['department'])
        df['role_level'] = le.fit_transform(df['role_level'])
        
        X = df[['department', 'role_level', 'monthly_salary', 'avg_weekly_hours', 'projects_handled', 'performance_rating', 'absences_days', 'job_satisfaction']]
        y = df['attrition']
        
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        model = RandomForestClassifier(random_state=42)
        model.fit(X_train, y_train)
        accuracy = model.score(X_test, y_test)

        # Plotting
        plt.figure(figsize=(8, 5))
        df.groupby('department')['avg_weekly_hours'].mean().plot(kind='bar', color='#6366f1')
        plt.title('Average Weekly Hours by Department')
        plt.xlabel('Department (Encoded)')
        plt.ylabel('Average Hours')
        # Plotting (Thread-safe Object-Oriented approach)
        fig, ax = plt.subplots(figsize=(8, 5))
        df.groupby('department_original')['avg_weekly_hours'].mean().plot(kind='bar', color='#6366f1', ax=ax)
        ax.set_title('Average Weekly Hours by Department')
        ax.set_xlabel('Department')
        ax.set_ylabel('Average Hours')
        plt.tight_layout()
        
        # Save to Buffer
        img = io.BytesIO()
        plt.savefig(img, format='png')
        fig.savefig(img, format='png')
        img.seek(0)
        graph_url = base64.b64encode(img.getvalue()).decode('utf8')
        plt.close()
        plt.close(fig)

        # Ensure employee_id exists for the report
        if 'employee_id' not in df.columns:
            df['employee_id'] = df.index.astype(str)
            
        high_risk = df[(df['avg_weekly_hours'] > 50) & (df['job_satisfaction'] < 3)][['employee_id']].head(5).to_dict(orient='records')

        return jsonify({
            'model_accuracy': accuracy,
            'high_risk_employees': high_risk,
            'graph_base64': f"data:image/png;base64,{graph_url}"
        })

    except Exception as e:
        print(f"❌ Python Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    # Use 0.0.0.0 to ensure it's reachable by Node.js
    app.run(host='0.0.0.0', port=5000, debug=True)