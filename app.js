lucide.createIcons();

// ---------------- VARIABLES ----------------

let moodLogs = [];
let selectedMood = null;
let chartInstance = null;


// ---------------- DOM ELEMENTS ----------------

const welcomeView = document.getElementById('welcomeView');
const humanCaptchaCheck = document.getElementById('humanCaptchaCheck');
const enterAppBtn = document.getElementById('enterAppBtn');
const journalView = document.getElementById('journalView');

const moodButtons = document.querySelectorAll('.mood-btn');
const moodNoteInput = document.getElementById('moodNoteInput');
const saveMoodBtn = document.getElementById('saveMoodBtn');
const logsContainer = document.getElementById('logsContainer');
const avgScoreBadge = document.getElementById('avgScoreBadge');
const currentDateBadge = document.getElementById('currentDateBadge');
const clearLogsBtn = document.getElementById('clearLogsBtn');

const sosModal = document.getElementById('sosModal');
const sosBtn = document.getElementById('sosBtn');
const openHelpBtn = document.getElementById('openHelpBtn');
const closeSosBtn = document.getElementById('closeSosBtn');


// ---------------- CURRENT DATE ----------------

const today = new Date();

currentDateBadge.textContent =
    today.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
    });


// ---------------- CAPTCHA ----------------

humanCaptchaCheck.addEventListener('change', (e) => {

    if (e.target.checked) {

        enterAppBtn.removeAttribute('disabled');

        enterAppBtn.className =
            "w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm rounded-xl transition shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer";

    } else {

        enterAppBtn.setAttribute('disabled', 'true');

        enterAppBtn.className =
            "w-full py-3.5 bg-slate-800 text-slate-400 font-semibold text-sm rounded-xl cursor-not-allowed transition flex items-center justify-center gap-2";
    }

});


// ---------------- PROCEED TO JOURNAL ----------------

enterAppBtn.onclick = async () => {

    welcomeView.classList.add('hidden');

    journalView.classList.remove('hidden');

    await loadMoods();

    initChart();

    renderLogs();
};


// ---------------- MOOD BUTTONS ----------------

moodButtons.forEach(btn => {

    btn.addEventListener('click', () => {

        moodButtons.forEach(b => {
            b.classList.remove('selected');
        });

        btn.classList.add('selected');

        selectedMood = {

            score: parseInt(btn.dataset.score),

            mood: btn.dataset.mood,

            emoji: btn.querySelector('span').textContent

        };


        // If mood is Awful, show SOS

        if (selectedMood.score === 1) {

            setTimeout(() => {

                sosModal.classList.remove('hidden');

            }, 350);

        }

    });

});


// ---------------- SAVE MOOD ----------------

saveMoodBtn.addEventListener('click', async () => {

    if (!selectedMood) {

        alert('Please select a mood emoji above first!');

        return;
    }


    const note = moodNoteInput.value.trim();

    const dateStr =
        today.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });


    const newEntry = {

        date: dateStr,

        score: selectedMood.score,

        mood: selectedMood.mood,

        emoji: selectedMood.emoji,

        note: note || 'No note added.'

    };


    try {

        const response = await fetch('/api/moods', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify(newEntry)

        });


        const data = await response.json();


        if (data.success) {

            moodLogs.push(newEntry);

            moodNoteInput.value = '';

            moodButtons.forEach(button => {
                button.classList.remove('selected');
            });

            selectedMood = null;

            renderLogs();

            updateChartData();

            alert('Mood saved successfully!');

        } else {

            alert(data.message || 'Unable to save mood.');

        }

    } catch (error) {

        console.error(error);

        alert('Could not connect to the server.');

    }

});


// ---------------- LOAD MOODS FROM FLASK ----------------

async function loadMoods() {

    try {

        const response = await fetch('/api/moods');


        if (!response.ok) {

            console.log('Unable to load moods.');

            return;

        }


        moodLogs = await response.json();

        renderLogs();


    } catch (error) {

        console.error('Error loading moods:', error);

    }

}


// ---------------- RENDER MOOD LOGS ----------------

function renderLogs() {

    logsContainer.innerHTML = '';

    const recentLogs =
        [...moodLogs].reverse().slice(0, 4);


    if (recentLogs.length === 0) {

        logsContainer.innerHTML =
            '<p class="text-slate-500 italic text-center py-2">No entries yet. Log your first mood above!</p>';

        avgScoreBadge.textContent = 'Avg: --';

        return;

    }


    recentLogs.forEach(entry => {

        const item = document.createElement('div');

        item.className =
            'p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start justify-between gap-3';


        item.innerHTML = `

            <div class="flex items-start gap-2.5">

                <span class="text-xl">
                    ${entry.emoji}
                </span>

                <div>

                    <div class="flex items-center gap-2">

                        <span class="font-bold text-slate-200">
                            ${entry.mood}
                        </span>

                        <span class="text-[10px] text-slate-500">
                            ${entry.date}
                        </span>

                    </div>

                    <p class="text-slate-400 text-[11px] mt-0.5">
                        ${entry.note}
                    </p>

                </div>

            </div>

            <span class="text-[10px] font-bold text-indigo-400 bg-indigo-950/40 px-2 py-0.5 rounded-md border border-indigo-900/50">
                ${entry.score}/5
            </span>

        `;


        logsContainer.appendChild(item);

    });


    // Calculate average

    const total =
        moodLogs.reduce(
            (acc, curr) => acc + curr.score,
            0
        );


    const avg =
        (total / moodLogs.length).toFixed(1);


    avgScoreBadge.textContent =
        `Avg: ${avg} / 5`;

}


// ---------------- CHART ----------------

function initChart() {

    const canvas =
        document.getElementById('moodChart');


    if (!canvas) {
        return;
    }


    const ctx =
        canvas.getContext('2d');


    const labels =
        moodLogs.map(l => l.date);


    const scores =
        moodLogs.map(l => l.score);


    const gradient =
        ctx.createLinearGradient(0, 0, 0, 160);


    gradient.addColorStop(
        0,
        'rgba(99, 102, 241, 0.45)'
    );


    gradient.addColorStop(
        1,
        'rgba(99, 102, 241, 0.0)'
    );


    chartInstance = new Chart(ctx, {

        type: 'line',

        data: {

            labels: labels,

            datasets: [{

                label: 'Mood Level',

                data: scores,

                borderColor: '#6366f1',

                borderWidth: 2.5,

                backgroundColor: gradient,

                fill: true,

                tension: 0.35,

                pointBackgroundColor: '#818cf8',

                pointRadius: 4,

                pointHoverRadius: 6

            }]

        },


        options: {

            responsive: true,

            maintainAspectRatio: false,

            scales: {

                y: {

                    min: 1,

                    max: 5,

                    ticks: {

                        stepSize: 1,

                        color: '#64748b',

                        font: {
                            size: 10
                        }

                    },

                    grid: {
                        color: 'rgba(51, 65, 85, 0.25)'
                    }

                },


                x: {

                    ticks: {

                        color: '#64748b',

                        font: {
                            size: 10
                        }

                    },

                    grid: {
                        display: false
                    }

                }

            },


            plugins: {

                legend: {
                    display: false
                },

                tooltip: {

                    backgroundColor: '#0f172a',

                    titleColor: '#e2e8f0',

                    bodyColor: '#94a3b8',

                    borderColor: '#334155',

                    borderWidth: 1,

                    padding: 8

                }

            }

        }

    });

}


// ---------------- UPDATE CHART ----------------

function updateChartData() {

    if (!chartInstance) {
        return;
    }


    chartInstance.data.labels =
        moodLogs.map(l => l.date);


    chartInstance.data.datasets[0].data =
        moodLogs.map(l => l.score);


    chartInstance.update();

}


// ---------------- RESET DATA ----------------

clearLogsBtn.addEventListener('click', async () => {

    const confirmed =
        confirm('Are you sure you want to reset your mood history?');


    if (!confirmed) {
        return;
    }


    try {

        const response =
            await fetch('/api/moods', {
                method: 'DELETE'
            });


        const data =
            await response.json();


        if (data.success) {

            moodLogs = [];

            renderLogs();

            updateChartData();

            alert('Mood history has been reset.');

        }

    } catch (error) {

        console.error(error);

        alert('Could not connect to the server.');

    }

});


// ---------------- SOS MODAL ----------------

sosBtn.onclick = () => {

    sosModal.classList.remove('hidden');

};


openHelpBtn.onclick = () => {

    sosModal.classList.remove('hidden');

};


closeSosBtn.onclick = () => {

    sosModal.classList.add('hidden');

};


sosModal.onclick = (e) => {

    if (e.target === sosModal) {

        sosModal.classList.add('hidden');

    }

};

// Professional Counsellor Coming Soon
const counsellorBtn = document.getElementById('counsellorBtn');

if (counsellorBtn) {
  counsellorBtn.addEventListener('click', () => {
    alert(
      'Professional counselling support is coming soon. ' +
      'MoodCraft will partner with verified counsellors and institutional wellness services.'
    );
  });
}