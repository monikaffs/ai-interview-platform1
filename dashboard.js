function filterHistoryTable() {
    const input = document.getElementById("history-search");
    const filter = input.value.toUpperCase();
    document.querySelectorAll(".history-row").forEach(row => {
        row.style.display = row.innerText.toUpperCase().includes(filter) ? "" : "none";
    });
}

function filterHistoryStatus(status, btn) {
    document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll(".history-row").forEach(row => {
        row.style.display = (status === 'all' || row.getAttribute('data-status') === status) ? "" : "none";
    });
}

// Session Sync Logic
async function syncSession() {
    const { data: { user } } = await window.supabase.auth.getUser();
    if (user && !"{{ session.get('user_name', '') }}") {
        await fetch('/api/set_session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: user.user_metadata.full_name, email: user.email })
        });
        window.location.reload();
    }
}
if(window.location.pathname === '/dashboard') syncSession();

// static/js/dashboard.js

async function loadDashboardStats() {
    const { data: { user } } = await supabase.auth.getUser();

    // Fetch total completed sessions
    const { count, error } = await supabase
        .from('interview_sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'completed');

    if (!error) {
        const totalEl = document.getElementById('stat-total-interviews');
        if (totalEl) totalEl.innerText = count;
    }
}

// Run on load
document.addEventListener('DOMContentLoaded', loadDashboardStats);

// static/js/dashboard.js

async function initDashboard() {
    const { data: { user } } = await window.supabase.auth.getUser();
    if (!user) return;

    // 1. FETCH REAL STATS
    const { data: sessions, error: sErr } = await window.supabase
        .from('interview_sessions')
        .select('status, final_score')
        .eq('user_id', user.id);

    if (!sErr) {
        const stats = {
            total: sessions.length,
            completed: sessions.filter(s => s.status === 'completed').length,
            pending: sessions.filter(s => s.status === 'ongoing' || s.status === 'pending').length,
            avgScore: sessions.filter(s => s.final_score > 0)
                              .reduce((acc, curr) => acc + curr.final_score, 0) / (sessions.length || 1)
        };

        // Update UI IDs (Make sure these IDs exist in dashboard.html)
        if(document.getElementById('stat-total')) document.getElementById('stat-total').innerText = stats.total;
        if(document.getElementById('stat-completed')) document.getElementById('stat-completed').innerText = stats.completed;
        if(document.getElementById('stat-pending')) document.getElementById('stat-pending').innerText = stats.pending;
    }

    // 2. FETCH REAL HISTORY (Recent 3)
    const { data: history, error: hErr } = await window.supabase
        .from('interview_sessions')
        .select(`
            id, started_at, status, 
            interview_reports (overall_score)
        `)
        .eq('user_id', user.id)
        .order('started_at', { ascending: false })
        .limit(3);

    const historyContainer = document.getElementById('recent-history-list');
    if (historyContainer && history) {
        historyContainer.innerHTML = history.map(item => `
            <div class="history-row" data-status="${item.status}">
                <div class="job-meta">
                    <span class="j-role">AI Evaluation Session</span>
                    <span class="j-company">${new Date(item.started_at).toLocaleDateString()}</span>
                </div>
                <div class="score-pill">${item.interview_reports?.overall_score || 'N/A'}%</div>
                <div class="status-glow ${item.status}">
                    <span class="s-dot"></span> ${item.status.toUpperCase()}
                </div>
                <a href="/results?session=${item.id}" class="aurora-link-btn">View Report</a>
            </div>
        `).join('');
    }
}

document.addEventListener('DOMContentLoaded', initDashboard);

