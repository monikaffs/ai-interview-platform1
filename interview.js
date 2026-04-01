/**
 * AI Hire - Premium Interview Logic (Phase 2)
 * Includes: Supabase Session Persistence, Camera/Mic, STT/TTS, and Chat.
 */

console.log("Interview Engine Initialized...");

// --- 1. GLOBAL SCOPE ATTACHMENT ---
window.startInterview = startInterview;
window.showEndModal = showEndModal;
window.closeEndModal = closeEndModal;
window.finalExit = finalExit;

// --- 2. ELEMENTS ---
const chatWindow = document.getElementById('chat-window');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById("mic-btn"); 
const avatarCircle = document.querySelector('.avatar-circle');
const aiStatusIndicator = document.getElementById("ai-status");
const timerDisplay = document.getElementById('session-timer');

// --- 3. STATE ---
let interviewStarted = false;
let isAiSpeaking = false;
let startTime;
let timerInterval;
window.currentSessionId = null; // Global reference for the database

// --- 4. SPEECH RECOGNITION (STT) ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;
if (recognition) {
    recognition.lang = 'en-US';
    recognition.onresult = (e) => {
        if (userInput) {
            userInput.value = e.results[0][0].transcript;
            sendMessage();
        }
    };
}

// --- 5. THE START INTERVIEW FUNCTION (FIXED) ---
async function startInterview() {
    console.log("Initializing Secure Session...");
    
    try {
        // A. Create Session in Supabase first
        const { data: { user } } = await window.supabase.auth.getUser();
        if (!user) throw new Error("No authenticated user found.");

        const { data: sessionData, error: sessionError } = await window.supabase
            .from('interview_sessions')
            .insert([{ 
                user_id: user.id, 
                status: 'ongoing',
                started_at: new Date() 
            }])
            .select()
            .single();

        if (sessionError) throw sessionError;
        window.currentSessionId = sessionData.id; 
        console.log("Session Created ID:", window.currentSessionId);

        // B. Request Camera & Mic
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        console.log("Hardware Access Granted.");
        
        const videoElement = document.getElementById('user-video');
        if (videoElement) videoElement.srcObject = stream;

        // C. UI Transition
        const rulesOverlay = document.getElementById("rules-screen");
        const header = document.getElementById("main-header");

        if (rulesOverlay) rulesOverlay.style.setProperty('display', 'none', 'important');
        if (header) header.style.setProperty('display', 'flex', 'important');

        // D. Logic Start
        interviewStarted = true;
        beginTimer(); 

        // E. AI Greeting
        setTimeout(() => {
            const msg = "Welcome. The system is now monitoring and connected to your profile. Please state your name and the position you are targeting for this evaluation.";
            appendMessage('ai', msg);
            speak(msg);
        }, 1000);

    } catch (err) {
        console.error("Critical System Error:", err);
        alert("Permissions Error: Camera and Microphone are mandatory. If session failed, please refresh.");
    }
}

// --- 6. CORE COMMUNICATION ---
async function sendMessage() {
    if (!userInput.value.trim() || isAiSpeaking || !window.currentSessionId) return;
    
    const message = userInput.value.trim();
    appendMessage('user', message);
    userInput.value = '';

    // 1. Log User Message to Supabase
    await window.supabase.from('interview_messages').insert([
        { session_id: window.currentSessionId, sender: 'user', content: message }
    ]);

    try {
        // 2. Get Response from Flask AI
        const response = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: message })
        });
        const data = await response.json();
        
        if (data.response) {
            appendMessage('ai', data.response);
            speak(data.response);

            // 3. Log AI Response to Supabase
            await window.supabase.from('interview_messages').insert([
                { session_id: window.currentSessionId, sender: 'ai', content: data.response }
            ]);
        }
    } catch (e) {
        console.error("Chat Error:", e);
    }
}

// --- 7. AUDIO FEEDBACK (TTS) ---
function speak(text) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    isAiSpeaking = true;

    utterance.onstart = () => {
        avatarCircle?.classList.add('ai-visual-speaking');
        if (aiStatusIndicator) aiStatusIndicator.style.display = "block";
        if (recognition) recognition.stop(); // Stop listening while AI speaks
    };

    utterance.onend = () => {
        avatarCircle?.classList.remove('ai-visual-speaking');
        if (aiStatusIndicator) aiStatusIndicator.style.display = "none";
        isAiSpeaking = false;
        // Resume listening after AI finishes
        if (interviewStarted && recognition) {
            try { recognition.start(); } catch(e) {}
        }
    };

    window.speechSynthesis.speak(utterance);
}

// --- 8. UTILITIES (Timer, Modals, Append) ---
function beginTimer() {
    startTime = Date.now();
    timerInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const totalSecs = Math.floor(elapsed / 1000);
        const mins = Math.floor(totalSecs / 60).toString().padStart(2, '0');
        const secs = (totalSecs % 60).toString().padStart(2, '0');
        if (timerDisplay) timerDisplay.innerText = `${mins}:${secs}`;
    }, 1000);
}

function appendMessage(role, text) {
    if (!chatWindow) return;
    const msgDiv = document.createElement('div');
    msgDiv.className = role === 'user' ? 'user-message' : 'ai-message';
    msgDiv.innerText = text;
    chatWindow.appendChild(msgDiv);
    chatWindow.scrollTo({ top: chatWindow.scrollHeight, behavior: 'smooth' });
}

function showEndModal() { document.getElementById("custom-confirm-modal").style.display = "flex"; }
function closeEndModal() { document.getElementById("custom-confirm-modal").style.display = "none"; }

// static/js/interview.js

async function finalExit() {
    const btn = document.querySelector('.btn-danger-solid');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Finalizing Report...';

    // 1. Mark session as completed
    await window.supabase
        .from('interview_sessions')
        .update({ status: 'completed', completed_at: new Date() })
        .eq('id', window.currentSessionId);

    // 2. Fetch all messages for the transcript
    const { data: messages } = await window.supabase
        .from('interview_messages')
        .select('sender, content')
        .eq('session_id', window.currentSessionId)
        .order('timestamp', { ascending: true });

    const fullTranscript = messages.map(m => `${m.sender.toUpperCase()}: ${m.content}`).join('\n');

    // 3. Call the Grader API
    const response = await fetch('/api/generate_report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            session_id: window.currentSessionId, 
            transcript: fullTranscript 
        })
    });

    const result = await response.json();
    
    if (result.status === 'success') {
        const report = JSON.parse(result.report);
        
        // 4. Save the generated report to Supabase
        await window.supabase
            .from('interview_reports')
            .insert([{
                session_id: window.currentSessionId,
                technical_score: report.technical_score,
                communication_score: report.communication_score,
                confidence_score: report.confidence_score,
                feedback_summary: report.feedback_summary,
                roadmap_items: report.roadmap_items
            }]);

        showToast("Analysis Complete!", "success");
        // 5. Redirect to results with the specific session ID
        setTimeout(() => {
            window.location.href = `/results?session=${window.currentSessionId}`;
        }, 1000);
    } else {
        window.location.href = "/dashboard";
    }
}

// Listeners
if (sendBtn) sendBtn.addEventListener('click', sendMessage);
if (userInput) userInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
if (micBtn) micBtn.addEventListener('click', () => { if (!isAiSpeaking && recognition) recognition.start(); });
