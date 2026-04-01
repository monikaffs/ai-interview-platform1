// static/js/view_all.js

async function loadFullHistory() {
    const { data: { user } } = await window.supabase.auth.getUser();

    const { data: interviews, error } = await window.supabase
        .from('interview_sessions')
        .select('*, interview_reports(overall_score)')
        .eq('user_id', user.id)
        .order('started_at', { ascending: false });

    const tableBody = document.getElementById('full-history-table');
    if (tableBody && interviews) {
        tableBody.innerHTML = interviews.map(i => `
            <tr class="history-row" data-status="${i.status}">
                <td>
                    <div class="job-info">
                        <strong>AI Interview</strong>
                        <span>ID: ${i.id.substring(0,8)}</span>
                    </div>
                </td>
                <td>${new Date(i.started_at).toDateString()}</td>
                <td><span class="status-badge ${i.status}">${i.status}</span></td>
                <td><strong>${i.interview_reports?.overall_score || '--'}%</strong></td>
                <td><a href="/results?session=${i.id}" class="action-link">View Analysis</a></td>
            </tr>
        `).join('');
    }
}
document.addEventListener('DOMContentLoaded', loadFullHistory);

