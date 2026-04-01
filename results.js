document.addEventListener("DOMContentLoaded", () => {
    const scoreRing = document.getElementById("main-score-ring");
    if (scoreRing) {
        const targetScore = parseInt(scoreRing.getAttribute("data-score"));
        const scoreDisplay = scoreRing.querySelector(".big-percent");
        let start = null;
        const step = (ts) => {
            if (!start) start = ts;
            const prog = Math.min((ts - start) / 2000, 1);
            const cur = Math.floor(prog * targetScore);
            scoreDisplay.innerText = cur;
            scoreRing.style.background = `conic-gradient(#8a2be2 0deg, #00d2ff ${cur * 3.6}deg, #161625 ${cur * 3.6}deg)`;
            if (prog < 1) window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
    }
});

// static/js/results.js

document.addEventListener("DOMContentLoaded", async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session');

    if (!sessionId) return;

    // Fetch the report from Supabase
    const { data: report, error } = await window.supabase
        .from('interview_reports')
        .select('*')
        .eq('session_id', sessionId)
        .single();

    if (error || !report) {
        console.error("Report not found");
        return;
    }

    // UPDATE THE UI WITH REAL DATA
    // 1. Overall Score Ring
    const scoreRing = document.getElementById("main-score-ring");
    const overall = Math.floor((report.technical_score + report.communication_score + report.confidence_score) / 3);
    
    if (scoreRing) {
        scoreRing.setAttribute("data-score", overall);
        // Trigger the animation (the function we wrote earlier)
        animateScoreRing(overall); 
    }

    // 2. Individual Bars
    updateBar("bar-technical", report.technical_score);
    updateBar("bar-communication", report.communication_score);
    updateBar("bar-confidence", report.confidence_score);

    // 3. AI Summary & Roadmap
    document.getElementById("ai-summary-text").innerText = report.feedback_summary;
    
    const roadmapContainer = document.getElementById("roadmap-list");
    if (roadmapContainer) {
        roadmapContainer.innerHTML = report.roadmap_items.map(item => `
            <div class="tip-node">
                <i class="fas fa-check-circle node-icon"></i>
                <div class="node-text">${item}</div>
            </div>
        `).join('');
    }
});

function updateBar(id, width) {
    const bar = document.getElementById(id);
    if (bar) bar.style.width = width + "%";
}

// In static/js/results.js
const roadmapContainer = document.getElementById("roadmap-accordion-container");
if (roadmapContainer && report.roadmap_items) {
    roadmapContainer.innerHTML = report.roadmap_items.map((item, index) => `
        <div class="accordion-item">
            <button class="accordion-header" onclick="toggleAccordion(this)">
                <div class="header-main">
                    <span class="node-num">0${index + 1}</span>
                    <span class="node-title">${item}</span>
                </div>
                <i class="fas fa-chevron-down"></i>
            </button>
            <div class="accordion-content">
                <div class="content-inner">
                    <p>Our AI suggests focusing on this area based on your interview transcript. Mastering this will increase your overall competency score.</p>
                </div>
            </div>
        </div>
    `).join('');
}

// Update inside static/js/results.js
const urlParams = new URLSearchParams(window.location.search);
const sessionId = urlParams.get('session');

// This allows you to open ANY old interview report just by having the link
const { data: report } = await window.supabase
    .from('interview_reports')
    .select('*, interview_sessions(started_at)')
    .eq('session_id', sessionId)
    .single();

    