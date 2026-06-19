// Calculation Logic & UI management

// Default Recipe definition (loaded from the original Google Sheet)
const DEFAULT_RECIPE = [
    { name: 'NR', phr: 100.0, sg: 0.92 },
    { name: 'Stearic acid', phr: 1.0, sg: 0.85 },
    { name: 'ZNO', phr: 5.0, sg: 5.60 },
    { name: 'caco3', phr: 150.0, sg: 2.80 },
    { name: 'Parafinic Oil', phr: 5.0, sg: 0.91 },
    { name: 'Wing Stay L', phr: 1.0, sg: 1.10 },
    { name: 'ZMBT', phr: 0.3, sg: 1.70 },
    { name: 'MBTS', phr: 2.0, sg: 1.60 },
    { name: 'Sulphur', phr: 1.0, sg: 2.00 }
];

// Color palette classes for stacked bar chart and legend
const COLOR_CLASSES = [
    'chem-color-0',
    'chem-color-1',
    'chem-color-2',
    'chem-color-3',
    'chem-color-4',
    'chem-color-5',
    'chem-color-6',
    'chem-color-7',
    'chem-color-8'
];

// App State
let state = {
    recipe: [],
    mixer: {
        chamberVolume: 1200,
        fillFactor: 0.75
    }
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    loadState();
    setupEventListeners();
    calculateAndRender();
    lucide.createIcons(); // Initialize icons
});

// Setup Event Listeners
function setupEventListeners() {
    // Add Row Button
    document.getElementById('btn-add-row').addEventListener('click', () => {
        state.recipe.push({
            name: 'สารเคมีใหม่',
            phr: 0,
            sg: 1.0
        });
        saveState();
        calculateAndRender();
    });

    // Reset Button
    document.getElementById('btn-reset').addEventListener('click', () => {
        if (confirm('คุณต้องการรีเซ็ตสูตรกลับเป็นค่าเริ่มต้นจาก Google Sheets ใช่หรือไม่?')) {
            state.recipe = JSON.parse(JSON.stringify(DEFAULT_RECIPE));
            state.mixer = { chamberVolume: 1200, fillFactor: 0.75 };
            saveState();
            
            // Update input fields in UI
            document.getElementById('chamber-volume').value = state.mixer.chamberVolume;
            document.getElementById('fill-factor').value = state.mixer.fillFactor;
            
            calculateAndRender();
        }
    });

    // Mixer Configuration Inputs
    const chamberInput = document.getElementById('chamber-volume');
    const fillFactorInput = document.getElementById('fill-factor');

    chamberInput.addEventListener('input', (e) => {
        let val = parseFloat(e.target.value);
        if (isNaN(val) || val <= 0) val = 1;
        state.mixer.chamberVolume = val;
        saveState();
        calculateAndRender();
    });

    fillFactorInput.addEventListener('input', (e) => {
        let val = parseFloat(e.target.value);
        if (isNaN(val) || val < 0) val = 0;
        if (val > 1) val = 1;
        state.mixer.fillFactor = val;
        saveState();
        calculateAndRender();
    });

    // Theme Toggle
    const themeToggleBtn = document.getElementById('theme-toggle');
    themeToggleBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-theme');
        document.body.classList.toggle('light-theme');
        const activeTheme = document.body.classList.contains('dark-theme') ? 'dark' : 'light';
        localStorage.setItem('theme', activeTheme);
    });

    // Apply Saved Theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
    }

    // Export CSV
    document.getElementById('btn-export-csv').addEventListener('click', exportToCSV);

    // Print
    document.getElementById('btn-print').addEventListener('click', () => {
        window.print();
    });
}

// Save state to LocalStorage
function saveState() {
    localStorage.setItem('chemcalc_state', JSON.stringify(state));
}

// Load state from LocalStorage or use defaults
function loadState() {
    const saved = localStorage.getItem('chemcalc_state');
    if (saved) {
        try {
            state = JSON.parse(saved);
        } catch (e) {
            console.error('Error parsing saved state', e);
            state.recipe = JSON.parse(JSON.stringify(DEFAULT_RECIPE));
        }
    } else {
        state.recipe = JSON.parse(JSON.stringify(DEFAULT_RECIPE));
    }
    
    // Set input values from loaded state
    document.getElementById('chamber-volume').value = state.mixer.chamberVolume;
    document.getElementById('fill-factor').value = state.mixer.fillFactor;
}

// Core Calculations & Rendering
function calculateAndRender() {
    const tbody = document.getElementById('recipe-tbody');
    tbody.innerHTML = '';

    // Calculate details
    let totalPhr = 0;
    let totalVol = 0;

    // First pass: Calculate volume for each row and accumulate totals
    const rowsData = state.recipe.map((item, index) => {
        const phr = parseFloat(item.phr) || 0;
        const sg = parseFloat(item.sg) || 0;
        const vol = sg > 0 ? phr / sg : 0;
        
        totalPhr += phr;
        totalVol += vol;

        return {
            ...item,
            phr,
            sg,
            vol
        };
    });

    // Compute compound SG and target volume
    const compoundSg = totalVol > 0 ? totalPhr / totalVol : 0;
    const targetVolume = state.mixer.chamberVolume * state.mixer.fillFactor;
    const totalBatchWeight = targetVolume * compoundSg;
    
    // Multiplication Factor (MF) = Batch Weight / Total Phr
    const mf = totalPhr > 0 ? totalBatchWeight / totalPhr : 0;

    // Second pass: Calculate batch weights for each item, render rows
    let sumWeight = 0;
    
    rowsData.forEach((row, index) => {
        const weight = row.phr * mf;
        sumWeight += weight;

        const tr = document.createElement('tr');
        tr.className = 'recipe-row';
        
        // Dynamic color for legend matching
        const colorClass = COLOR_CLASSES[index % COLOR_CLASSES.length];

        tr.innerHTML = `
            <td class="col-drag">
                <span class="drag-handle"><i data-lucide="grip-vertical" style="width: 16px; height: 16px;"></i></span>
            </td>
            <td class="col-name">
                <input type="text" class="table-input val-name" value="${escapeHtml(row.name)}" data-index="${index}">
            </td>
            <td class="col-phr">
                <input type="number" class="table-input val-phr" value="${row.phr}" min="0" step="any" data-index="${index}">
            </td>
            <td class="col-sg">
                <input type="number" class="table-input val-sg" value="${row.sg}" min="0.01" step="any" data-index="${index}">
            </td>
            <td class="col-vol" id="vol-${index}">
                ${row.vol.toFixed(2)}
            </td>
            <td class="col-weight" id="weight-${index}">
                ${weight.toFixed(2)}
            </td>
            <td class="col-action">
                <button class="btn-delete-row" data-index="${index}" title="ลบแถว">
                    <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                </button>
            </td>
        `;

        tbody.appendChild(tr);
    });

    // Update Totals in Table Footer
    document.getElementById('total-phr').innerText = totalPhr.toFixed(2);
    document.getElementById('compound-sg-inline').innerText = compoundSg.toFixed(2);
    document.getElementById('total-vol').innerText = totalVol.toFixed(2);
    document.getElementById('total-weight').innerText = sumWeight.toFixed(2);

    // Update Batch Target Volume Display
    document.getElementById('target-volume-display').innerHTML = `${targetVolume.toFixed(2)} <span class="unit">cm³</span>`;

    // Update KPI Cards
    document.getElementById('kpi-total-phr').innerText = totalPhr.toFixed(2);
    document.getElementById('kpi-compound-sg').innerText = compoundSg.toFixed(2);
    document.getElementById('kpi-total-vol').innerText = totalVol.toFixed(2);
    document.getElementById('kpi-batch-weight').innerText = totalBatchWeight.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    document.getElementById('kpi-mf').innerText = mf.toFixed(2);

    // Update MF Details Text
    const mfDetails = document.getElementById('mf-calc-details');
    if (mfDetails) {
        mfDetails.innerText = `${totalBatchWeight.toFixed(0)} / ${totalPhr.toFixed(1)} = ${mf.toFixed(2)}`;
    }

    // Attach Row Input Event Listeners
    setupRowInputs();

    // Render Stacked Bar Chart & Legend
    renderChart(rowsData, totalVol);
    
    // Refresh Icons for newly created rows
    lucide.createIcons();
}

// Row inputs setup
function setupRowInputs() {
    // Names change
    document.querySelectorAll('.val-name').forEach(input => {
        input.addEventListener('change', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            state.recipe[index].name = e.target.value;
            saveState();
        });
    });

    // Phr change
    document.querySelectorAll('.val-phr').forEach(input => {
        input.addEventListener('input', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            let val = parseFloat(e.target.value);
            if (isNaN(val) || val < 0) val = 0;
            state.recipe[index].phr = val;
            saveState();
            calculateAndRender();
        });
    });

    // SG change
    document.querySelectorAll('.val-sg').forEach(input => {
        input.addEventListener('input', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            let val = parseFloat(e.target.value);
            if (isNaN(val) || val < 0) val = 0.01; // Avoid divide by zero
            state.recipe[index].sg = val;
            saveState();
            calculateAndRender();
        });
    });

    // Delete row buttons
    document.querySelectorAll('.btn-delete-row').forEach(button => {
        button.addEventListener('click', (e) => {
            const btn = e.currentTarget;
            const index = parseInt(btn.getAttribute('data-index'));
            if (state.recipe.length <= 1) {
                alert('ต้องมีสารเคมีอย่างน้อย 1 รายการในตารางสูตร');
                return;
            }
            if (confirm(`คุณต้องการลบสารเคมี "${state.recipe[index].name}" หรือไม่?`)) {
                state.recipe.splice(index, 1);
                saveState();
                calculateAndRender();
            }
        });
    });
}

// Render Stacked Bar Chart for Volume Distribution
function renderChart(rowsData, totalVol) {
    const distBar = document.getElementById('distribution-bar');
    const legend = document.getElementById('chart-legend');
    distBar.innerHTML = '';
    legend.innerHTML = '';

    if (totalVol <= 0) return;

    rowsData.forEach((row, index) => {
        const volPct = totalVol > 0 ? (row.vol / totalVol) * 100 : 0;
        
        if (volPct <= 0) return; // Skip zero volumes in chart

        const colorClass = COLOR_CLASSES[index % COLOR_CLASSES.length];

        // 1. Create Chart Segment
        const segment = document.createElement('div');
        segment.className = `bar-segment ${colorClass}`;
        segment.style.width = `${volPct}%`;
        segment.setAttribute('data-tooltip', `${row.name}: ${volPct.toFixed(1)}% (${row.vol.toFixed(1)} cm³)`);
        distBar.appendChild(segment);

        // 2. Create Legend Item
        const legendItem = document.createElement('div');
        legendItem.className = 'legend-item';
        legendItem.innerHTML = `
            <div class="legend-color ${colorClass}"></div>
            <span>${escapeHtml(row.name)}</span>
            <span class="legend-value">${volPct.toFixed(1)}%</span>
        `;
        legend.appendChild(legendItem);
    });
}

// Helper to escape HTML tags
function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Export to CSV
function exportToCSV() {
    let csv = [];
    
    // Title & Info
    csv.push('\uFEFF' + 'รายงานผลการคำนวณยางคอมเปาวด์');
    csv.push(`วันที่ส่งออก,${new Date().toLocaleDateString('th-TH')} ${new Date().toLocaleTimeString('th-TH')}`);
    csv.push('');
    
    // Mixer Config
    csv.push('การตั้งค่าเครื่องบดผสม (Mixer Configuration)');
    csv.push(`ปริมาตรห้องบด (Chamber Volume) (cm3),${state.mixer.chamberVolume}`);
    csv.push(`ตัวคูณการเติม (Fill Factor),${state.mixer.fillFactor}`);
    csv.push(`ปริมาตรคอมเปาวด์เป้าหมาย (cm3),${(state.mixer.chamberVolume * state.mixer.fillFactor).toFixed(2)}`);
    csv.push('');
    
    // Recipe Table Headers
    csv.push('ชื่อสารเคมี,ปริมาณ Phr,ถ.พ. (SG),ปริมาตร (cm3),น้ำหนัก (g)');
    
    // Calculate values for table
    let totalPhr = 0;
    let totalVol = 0;
    
    const rowsData = state.recipe.map(item => {
        const phr = parseFloat(item.phr) || 0;
        const sg = parseFloat(item.sg) || 0;
        const vol = sg > 0 ? phr / sg : 0;
        totalPhr += phr;
        totalVol += vol;
        return { name: item.name, phr, sg, vol };
    });

    const compoundSg = totalVol > 0 ? totalPhr / totalVol : 0;
    const targetVolume = state.mixer.chamberVolume * state.mixer.fillFactor;
    const totalBatchWeight = targetVolume * compoundSg;
    const mf = totalPhr > 0 ? totalBatchWeight / totalPhr : 0;

    let sumWeight = 0;
    rowsData.forEach(row => {
        const weight = row.phr * mf;
        sumWeight += weight;
        csv.push(`"${row.name.replace(/"/g, '""')}",${row.phr.toFixed(2)},${row.sg.toFixed(2)},${row.vol.toFixed(2)},${weight.toFixed(2)}`);
    });

    // Total Row
    csv.push(`รวม (Total),${totalPhr.toFixed(2)},${compoundSg.toFixed(2)},${totalVol.toFixed(2)},${sumWeight.toFixed(2)}`);
    csv.push('');

    // Summary KPIs
    csv.push('สรุปผลลัพธ์ (Results Summary)');
    csv.push(`ถ.พ. ยางคอมเปาวด์ (Compound SG),${compoundSg.toFixed(4)}`);
    csv.push(`น้ำหนักคอมเปาวด์รวม (Batch Weight Q) (g),${totalBatchWeight.toFixed(2)}`);
    csv.push(`ตัวคูณสูตร (MF),${mf.toFixed(4)}`);

    // Download CSV
    const csvContent = csv.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Compound_Formula_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
