import os
import requests
import json
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from functools import wraps
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "ai_hire_premium_secret_77")

# --- CONFIGURATION ---
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
MODEL_NAME = "google/gemini-2.0-flash-001"

# Import System Prompt
try:
    from prompts import SYSTEM_PROMPT
except ImportError:
    SYSTEM_PROMPT = "You are a senior technical interviewer. Conduct a professional interview."

# --- HELPERS ---

def get_initials(name):
    if not name: return "AI"
    parts = name.split()
    return (parts[0][0] + (parts[1][0] if len(parts) > 1 else parts[0][1])).upper()

def login_required(f):
    """Decorator to protect routes from unauthenticated users."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            if request.path.startswith('/api/'):
                return jsonify({"error": "Unauthorized"}), 401
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function

# --- AUTH & SESSION ROUTES ---

@app.route('/')
def index():
    """Main Landing Page."""
    return render_template('index.html')

@app.route('/api/set_session', methods=['POST'])
def set_session():
    """Bridge: Frontend Supabase Auth -> Flask Session."""
    data = request.get_json()
    user_id = data.get('id')
    email = data.get('email')
    name = data.get('name', 'User')

    if user_id and email:
        session['user_id'] = user_id
        session['user_name'] = name
        session['email'] = email
        session['initials'] = get_initials(name)
        return jsonify({"status": "success"}), 200
    return jsonify({"status": "error"}), 400

@app.route('/login')
def login():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('login.html')

@app.route('/signup')
def signup():
    return render_template('signup.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))

# --- PAGE ROUTES ---

@app.route('/dashboard')
@login_required
def dashboard():
    return render_template('dashboard.html', name=session['user_name'], initials=session['initials'])

@app.route('/profile')
@login_required
def profile():
    return render_template('profile.html', name=session['user_name'], initials=session['initials'], email=session['email'])

@app.route('/view_all')
@login_required
def view_all():
    return render_template('view_all.html', name=session['user_name'], initials=session['initials'])

@app.route('/results')
@login_required
def results():
    return render_template('results.html', name=session['user_name'], initials=session['initials'])

# --- AI INTERVIEW CORE ---

@app.route('/interview')
@login_required
def interview():
    session['chat_history'] = []
    return render_template('interview.html')

@app.route('/chat', methods=['POST'])
@login_required
def chat():
    user_input = request.json.get("message")
    if not user_input:
        return jsonify({"error": "No message"}), 400

    if 'chat_history' not in session:
        session['chat_history'] = []

    user_context = {
        "name": session.get("user_name"),
        "role": session.get("current_role", "Candidate"),
        "experience": session.get("experience_level", "Entry-level")
    }

    session['chat_history'].append({"role": "user", "content": user_input})
    full_system_prompt = f"{SYSTEM_PROMPT}\nCandidate: {user_context['name']}\nTarget Role: {user_context['role']}\nLevel: {user_context['experience']}"
    messages = [{"role": "system", "content": full_system_prompt}] + session['chat_history']

    try:
        response = requests.post(
            url="https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json"},
            json={"model": MODEL_NAME, "messages": messages}
        )
        if response.status_code == 200:
            ai_message = response.json()['choices'][0]['message']['content']
            session['chat_history'].append({"role": "assistant", "content": ai_message})
            session.modified = True
            return jsonify({"response": ai_message})
        return jsonify({"error": "AI Engine unavailable"}), 502
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- THE REAL EVALUATOR (FINALIZING REPORT) ---

@app.route('/api/generate_report', methods=['POST'])
@login_required
def generate_report():
    data = request.get_json()
    session_id = data.get('session_id')
    transcript = data.get('transcript')

    if not session_id or not transcript:
        return jsonify({"error": "Missing data"}), 400

    grader_prompt = f"""
    Analyze this interview transcript:
    {transcript}

    Return JSON ONLY:
    {{
      "technical_score": (0-100),
      "communication_score": (0-100),
      "confidence_score": (0-100),
      "overall_score": (0-100),
      "feedback_summary": "Professional summary",
      "roadmap_items": ["3 study topics"]
    }}
    """

    try:
        response = requests.post(
            url="https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json"},
            json={"model": MODEL_NAME, "messages": [{"role": "system", "content": grader_prompt}]}
        )
        if response.status_code == 200:
            report_raw = response.json()['choices'][0]['message']['content']
            # Clean possible markdown from AI response
            report_clean = report_raw.replace('```json', '').replace('```', '').strip()
            return jsonify({"status": "success", "report": report_clean}), 200
        return jsonify({"error": "AI Grader failed"}), 502
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- UTILITIES ---

@app.route('/api/update_context', methods=['POST'])
@login_required
def update_context():
    data = request.get_json()
    session['current_role'] = data.get('role')
    session['experience_level'] = data.get('experience')
    return jsonify({"status": "Context updated"}), 200

@app.route('/clear')
def clear():
    session.clear()
    return "Session cleared."

if __name__ == '__main__':
    app.run(debug=True, port=5000)

    