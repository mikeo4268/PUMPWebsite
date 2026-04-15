/**
 * PUMP DCF Model — Segmented Two-Stream Discounted Cash Flow
 * ProPetro Holding Corp. | Perplexity Stock Pitch Competition 2026
 *
 * Stream 1: Completions (PDP) — mature, slowly declining OFS business
 * Stream 2: PROPWR (PUD)     — power infrastructure, ramping 2026–2030
 *
 * WACC: 9.0% (derived: Rf 4.34% + β 0.76 × ERP 5.5% = 8.52% CoE;
 *              blended with 7.5% pre-tax CoD at 27% weight, 8.75% tax rate)
 * Terminal growth: 2.5% (Gordon Growth)
 * Cross-check: 8× terminal EBITDA exit
 * Projection period: 2025A → 2032E
 */

/* ─── Model Assumptions ────────────────────────────────────────── */
const DCF = {
  wacc: 0.090,
  terminalGrowth: 0.025,
  terminalMultiple: 8.0,
  taxRate: 0.0875,
  sharesOut: 122,        // millions diluted (post Jan 2026 equity offering)
  netDebt: 158,          // $M as of FY2025

  // ── Completions (PDP) segment ───────────────────────────────
  // Revenue: ~$929M in 2025 completions; fleet count declining from 70→~55 by 2028
  // EBITDA margin: 22% in 2025, compressing slightly as pricing softens
  completions: {
    revenue:  [929,  870,  810,  775,  760,  755,  750],   // 2026E–2032E $M
    margin:   [0.220,0.215,0.210,0.210,0.212,0.215,0.218], // EBITDA %
    capex:    [150,  120,  100,   90,   85,   82,   80],   // maint + small growth $M
    daLabel:  'Completions (PDP)',
  },

  // ── PROPWR (PUD) segment ─────────────────────────────────────
  // MW ramp: 240 committed (Q4 2025) → 550 MW by end 2027 → 750 MW 2028 → 1 GW 2030
  // Revenue driver: avg $140/MWh × 8,760 hrs × capacity factor 65% × MW deployed
  // Per-MW annual revenue ~$795K at steady state; blended lower early as ramp-up
  // EBITDA margin: 30% early (high CapEx period), expanding to 42% by 2030 (infra-like)
  // Data source: Statista/McKinsey (US DC demand 4× by 2030), CB Insights ($500B gap)
  propwr: {
    mwDeployed: [300,  430,  580,  720,  870, 1000, 1000], // MW avg deployed each year
    revenuePerMW: [0.72, 0.78, 0.80, 0.82, 0.83, 0.84, 0.84], // $M/MW/yr (blended DC+frac)
    margin:   [0.28, 0.32, 0.36, 0.40, 0.42, 0.43, 0.44],
    capex:    [260,  200,  120,   80,   60,   50,   45],   // $M heavy front-loaded buildout
    daLabel:  'PROPWR (PUD)',
  },

  years: ['2026E','2027E','2028E','2029E','2030E','2031E','2032E'],
  historical: {
    years:   ['2022A','2023A','2024A','2025A'],
    revenue: [1280,   1630,   1440,   1270],
    ebitda:  [137,    302,    50,     208],   // 2024 crater = non-cash impairment
  },
};

/* ─── Derived model ─────────────────────────────────────────────── */
function buildModel() {
  const n = DCF.years.length;
  const rows = {
    compRev:    [], compEBITDA: [], compCapex: [],
    propwrRev:  [], propwrEBITDA:[], propwrCapex:[],
    totalRev:   [], totalEBITDA:[], totalCapex:[],
    nopat:      [], fcf:        [], pv:        [],
  };

  for (let i = 0; i < n; i++) {
    const cRev   = DCF.completions.revenue[i];
    const cEBITDA = cRev * DCF.completions.margin[i];
    const cCapex  = DCF.completions.capex[i];

    const pRev    = DCF.propwr.mwDeployed[i] * DCF.propwr.revenuePerMW[i];
    const pEBITDA = pRev * DCF.propwr.margin[i];
    const pCapex  = DCF.propwr.capex[i];

    const tRev    = cRev + pRev;
    const tEBITDA = cEBITDA + pEBITDA;
    const tCapex  = cCapex + pCapex;

    // D&A estimate: ~8% of revenue (OFS sector avg); add back to get to FCF
    const da      = tRev * 0.08;
    const ebit    = tEBITDA - da;
    const nopat   = ebit * (1 - DCF.taxRate);
    const fcf     = nopat + da - tCapex;  // unlevered FCF
    const discFactor = Math.pow(1 + DCF.wacc, i + 1);
    const pv      = fcf / discFactor;

    rows.compRev.push(cRev);
    rows.compEBITDA.push(+cEBITDA.toFixed(1));
    rows.compCapex.push(cCapex);
    rows.propwrRev.push(+(pRev).toFixed(1));
    rows.propwrEBITDA.push(+pEBITDA.toFixed(1));
    rows.propwrCapex.push(pCapex);
    rows.totalRev.push(+tRev.toFixed(1));
    rows.totalEBITDA.push(+tEBITDA.toFixed(1));
    rows.totalCapex.push(tCapex);
    rows.nopat.push(+nopat.toFixed(1));
    rows.fcf.push(+fcf.toFixed(1));
    rows.pv.push(+pv.toFixed(1));
  }

  // Terminal value (2032 FCF)
  const termFCF    = rows.fcf[n - 1];
  const tvGGM      = (termFCF * (1 + DCF.terminalGrowth)) / (DCF.wacc - DCF.terminalGrowth);
  const pvTV       = tvGGM / Math.pow(1 + DCF.wacc, n);
  const tvMultiple = rows.totalEBITDA[n - 1] * DCF.terminalMultiple;
  const pvTVMult   = tvMultiple / Math.pow(1 + DCF.wacc, n);

  const pvFCFSum   = rows.pv.reduce((a, b) => a + b, 0);
  const evGGM      = pvFCFSum + pvTV;
  const evMult     = pvFCFSum + pvTVMult;
  const eqGGM      = evGGM - DCF.netDebt;
  const eqMult     = evMult - DCF.netDebt;
  const priceGGM   = eqGGM / DCF.sharesOut;
  const priceMult  = eqMult / DCF.sharesOut;

  return { rows, pvFCFSum, tvGGM, pvTV, tvMultiple, pvTVMult,
           evGGM, evMult, eqGGM, eqMult, priceGGM, priceMult };
}

/* ─── Chart rendering ───────────────────────────────────────────── */
let dcfChartInstance = null;
let pvBridgeInstance = null;

function fmt(v, decimals = 0) {
  return '$' + Math.round(v).toLocaleString() + (decimals ? '' : 'M');
}

function buildDCFCharts(model) {
  const p = palette ? palette() : {
    accent: '#e07820', blue: '#5b9bd5', green: '#5da040', red: '#c0392b',
    grid: 'rgba(255,255,255,0.06)', text: '#9ca3af', textMain: '#f5f0e8',
    surface2: '#1c1a17', border: 'rgba(255,255,255,0.08)',
  };

  // ── Chart A: Revenue streams stacked bar (hist + forecast) ──
  const ctxA = document.getElementById('dcfRevenueChart');
  if (ctxA) {
    if (dcfChartInstance) dcfChartInstance.destroy();

    const allYears  = [...DCF.historical.years, ...DCF.years];
    const histCount = DCF.historical.years.length;

    // Historical: single bar (total); Forecast: stacked completions + PROPWR
    const compData = [
      ...DCF.historical.revenue.map((r, i) => i < histCount ? null : 0),
      ...model.rows.compRev,
    ];

    // Rebuild: hist total as one series, forecast comp and propwr stacked
    const histRevData  = [...DCF.historical.revenue, ...Array(DCF.years.length).fill(null)];
    const fcastCompData = [...Array(histCount).fill(null), ...model.rows.compRev];
    const fcastPropwrData = [...Array(histCount).fill(null), ...model.rows.propwrRev];
    const ebitdaAll = [...DCF.historical.ebitda,  ...model.rows.totalEBITDA];

    const ctxCtx = ctxA.getContext('2d');
    const gradHist = ctxCtx.createLinearGradient(0, 0, 0, 240);
    gradHist.addColorStop(0, p.accent + 'aa');
    gradHist.addColorStop(1, p.accent + '33');

    const gradComp = ctxCtx.createLinearGradient(0, 0, 0, 240);
    gradComp.addColorStop(0, p.accent + 'cc');
    gradComp.addColorStop(1, p.accent + '44');

    const gradPropwr = ctxCtx.createLinearGradient(0, 0, 0, 240);
    gradPropwr.addColorStop(0, p.blue + 'cc');
    gradPropwr.addColorStop(1, p.blue + '44');

    dcfChartInstance = new Chart(ctxA, {
      type: 'bar',
      data: {
        labels: allYears,
        datasets: [
          {
            label: 'Historical Revenue ($M)',
            data: histRevData,
            backgroundColor: gradHist,
            borderColor: p.accent + '88',
            borderWidth: 1,
            borderRadius: 3,
            stack: 'hist',
            order: 3,
          },
          {
            label: 'Completions ($M)',
            data: fcastCompData,
            backgroundColor: gradComp,
            borderColor: p.accent,
            borderWidth: 1.5,
            borderRadius: 3,
            stack: 'forecast',
            order: 2,
          },
          {
            label: 'PROPWR ($M)',
            data: fcastPropwrData,
            backgroundColor: gradPropwr,
            borderColor: p.blue,
            borderWidth: 1.5,
            borderRadius: [3, 3, 0, 0],
            stack: 'forecast',
            order: 2,
          },
          {
            type: 'line',
            label: 'Total EBITDA ($M)',
            data: ebitdaAll,
            borderColor: p.green,
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            pointRadius: allYears.map((_, i) => i === 3 ? 6 : 4),
            pointBackgroundColor: allYears.map((_, i) => i === 3 ? p.red : p.green),
            tension: 0.35,
            yAxisID: 'yEBITDA',
            stack: undefined,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: { color: p.text, font: { size: 10 }, boxWidth: 10, padding: 12, usePointStyle: true },
          },
          tooltip: {
            backgroundColor: p.surface2,
            borderColor: p.border,
            borderWidth: 1,
            titleColor: p.textMain,
            bodyColor: p.text,
            padding: 10,
            callbacks: {
              label(item) {
                if (item.raw === null) return null;
                return `  ${item.dataset.label}: $${Math.round(item.raw)}M`;
              },
              afterBody(items) {
                const yr = items[0].label;
                if (yr === '2024A') return ['  ⚠ EBITDA crater = non-cash impairment'];
                return [];
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            grid: { color: p.grid },
            ticks: { color: p.text, font: { size: 10, family: "'JetBrains Mono', monospace" } },
            border: { color: p.border },
          },
          y: {
            stacked: true,
            grid: { color: p.grid },
            ticks: { color: p.text, font: { size: 10 }, callback: v => `$${v}M` },
            border: { color: p.border },
            title: { display: true, text: 'Revenue ($M)', color: p.text, font: { size: 10 } },
          },
          yEBITDA: {
            type: 'linear',
            position: 'right',
            grid: { drawOnChartArea: false },
            ticks: { color: p.green, font: { size: 10 }, callback: v => `$${v}M` },
            border: { color: p.border },
            title: { display: true, text: 'EBITDA ($M)', color: p.green, font: { size: 10 } },
          },
        },
      },
      plugins: [{
        id: 'dcfDivider',
        afterDatasetsDraw(chart) {
          const { ctx: c, chartArea, scales } = chart;
          // Draw a dashed vertical line between 2025A and 2026E (between index 3 and 4)
          const x = (scales.x.getPixelForValue(3) + scales.x.getPixelForValue(4)) / 2;
          c.save();
          c.beginPath();
          c.strokeStyle = p.text;
          c.lineWidth = 1;
          c.setLineDash([4, 4]);
          c.moveTo(x, chartArea.top);
          c.lineTo(x, chartArea.bottom);
          c.stroke();
          c.setLineDash([]);
          c.font = "500 9px 'Satoshi', sans-serif";
          c.fillStyle = p.text;
          c.textAlign = 'center';
          c.fillText('← Actual  Forecast →', x, chartArea.top + 10);
          c.restore();
        },
      }],
    });
  }

  // ── Chart B: PV bridge / waterfall ──────────────────────────
  const ctxB = document.getElementById('dcfBridgeChart');
  if (ctxB) {
    if (pvBridgeInstance) pvBridgeInstance.destroy();

    const pvFCF  = Math.round(model.pvFCFSum);
    const pvTV   = Math.round(model.pvTV);
    const netDbt = -DCF.netDebt;
    const ev     = Math.round(model.evGGM);
    const equity = Math.round(model.eqGGM);

    // Waterfall: floating bars
    const labels = ['PV of FCFs\n(2026–32)', 'Terminal\nValue (GGM)', 'Enterprise\nValue', 'Less:\nNet Debt', 'Equity\nValue'];
    const starts = [0, pvFCF, 0, ev, ev + netDbt];
    const ends   = [pvFCF, ev, ev, ev + netDbt, equity];
    const barData = ends.map((e, i) => e - starts[i]);
    const colors  = barData.map((v, i) => {
      if (i === 3) return p.red + 'cc';
      if (i === 4) return p.green + 'dd';
      return p.accent + 'cc';
    });

    pvBridgeInstance = new Chart(ctxB, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Base',
            data: starts,
            backgroundColor: 'transparent',
            borderColor: 'transparent',
            stack: 'stack',
          },
          {
            label: 'Value ($M)',
            data: barData,
            backgroundColor: colors,
            borderColor: colors.map(c => c.replace('cc','ff').replace('dd','ff')),
            borderWidth: 1.5,
            borderRadius: 4,
            stack: 'stack',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: p.surface2,
            borderColor: p.border,
            borderWidth: 1,
            titleColor: p.textMain,
            bodyColor: p.text,
            callbacks: {
              label(item) {
                if (item.datasetIndex === 0) return null;
                const v = Math.abs(item.raw);
                const sign = item.raw < 0 ? '−' : '+';
                return `  ${sign}$${v.toLocaleString()}M`;
              },
              afterLabel(item) {
                if (item.datasetIndex === 0) return null;
                const totals = { 0: pvFCF, 1: ev, 2: ev, 3: ev + netDbt, 4: equity };
                return `  → $${totals[item.dataIndex].toLocaleString()}M`;
              },
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: { color: p.text, font: { size: 10 }, maxRotation: 0 },
            border: { color: p.border },
          },
          y: {
            stacked: true,
            grid: { color: p.grid },
            ticks: { color: p.text, font: { size: 10 }, callback: v => `$${(v/1000).toFixed(1)}B` },
            border: { color: p.border },
          },
        },
      },
      plugins: [{
        id: 'endLabels',
        afterDatasetsDraw(chart) {
          const { ctx: c, scales } = chart;
          const totals = [pvFCF, ev, ev, ev + netDbt, equity];
          const prices = [null, null, null, null, model.priceGGM];
          chart.getDatasetMeta(1).data.forEach((bar, i) => {
            const v = totals[i];
            const y = scales.y.getPixelForValue(v) - 6;
            c.save();
            c.fillStyle = p.textMain;
            c.font = "600 10px 'Satoshi', sans-serif";
            c.textAlign = 'center';
            c.fillText(`$${Math.round(v/100)/10}B`, bar.x, y);
            if (prices[i] !== null) {
              c.fillStyle = p.accent;
              c.font = "700 11px 'Satoshi', sans-serif";
              c.fillText(`$${prices[i].toFixed(2)}/sh`, bar.x, y - 14);
            }
            c.restore();
          });
        },
      }],
    });
  }
}

/* ─── Init ─────────────────────────────────────────────────────── */
function initDCF() {
  const model = buildModel();

  // Expose for debugging
  window._dcfModel = model;

  // Populate summary table
  const summaryEl = document.getElementById('dcf-summary');
  if (summaryEl) {
    const rows = model.rows;
    const yrs = DCF.years;
    let html = '';
    const addRow = (label, data, fmt, cls='') =>
      `<tr class="${cls}"><td class="dcf-label">${label}</td>${data.map(v =>
        `<td>${v === null ? '—' : fmt(v)}</td>`).join('')}</tr>`;

    html += addRow('Revenue ($M)', rows.totalRev, v => `$${Math.round(v)}`, 'row-rev');
    html += addRow('— Completions', rows.compRev, v => `$${Math.round(v)}`, 'row-sub');
    html += addRow('— PROPWR', rows.propwrRev, v => `$${Math.round(v)}`, 'row-sub row-propwr');
    html += addRow('EBITDA ($M)', rows.totalEBITDA, v => `$${Math.round(v)}`, 'row-ebitda');
    html += addRow('EBITDA Margin', rows.totalEBITDA.map((e,i) => e/rows.totalRev[i]*100),
      v => `${v.toFixed(1)}%`, 'row-sub');
    html += addRow('CapEx ($M)', rows.totalCapex, v => `($${Math.round(v)})`, 'row-capex');
    html += addRow('Unlevered FCF ($M)', rows.fcf, v => {
      const s = v < 0 ? '(' : '';
      const e = v < 0 ? ')' : '';
      return `${s}$${Math.abs(Math.round(v))}${e}`;
    }, 'row-fcf');
    html += addRow('PV of FCF ($M)', rows.pv, v => `$${Math.round(v)}`, 'row-pv');

    summaryEl.innerHTML = html;
  }

  // Populate valuation bridge
  const bridgeEl = document.getElementById('dcf-bridge-text');
  if (bridgeEl) {
    bridgeEl.innerHTML = `
      <div class="bridge-item"><span>PV of FCFs (2026–2032)</span><span class="bridge-val">$${Math.round(model.pvFCFSum).toLocaleString()}M</span></div>
      <div class="bridge-item"><span>Terminal Value (GGM @ 2.5%)</span><span class="bridge-val">$${Math.round(model.pvTV).toLocaleString()}M</span></div>
      <div class="bridge-item bridge-total"><span>Enterprise Value</span><span class="bridge-val accent">$${Math.round(model.evGGM).toLocaleString()}M</span></div>
      <div class="bridge-item bridge-minus"><span>Less: Net Debt</span><span class="bridge-val red">($${DCF.netDebt.toLocaleString()}M)</span></div>
      <div class="bridge-item bridge-eq"><span>Equity Value</span><span class="bridge-val accent">$${Math.round(model.eqGGM).toLocaleString()}M</span></div>
      <div class="bridge-item bridge-price"><span>Implied Price/Share (122M diluted)</span><span class="bridge-val big-price">$${model.priceGGM.toFixed(2)}</span></div>
      <div class="bridge-item bridge-xcheck"><span>Cross-check (8× terminal EBITDA)</span><span class="bridge-val">$${model.priceMult.toFixed(2)}/sh</span></div>
    `;
  }

  // Populate WACC box
  const waccEl = document.getElementById('dcf-wacc');
  if (waccEl) {
    waccEl.innerHTML = `
      <div class="wacc-row"><span>Risk-Free Rate (10-yr UST)</span><span>4.34%</span></div>
      <div class="wacc-row"><span>Beta (5-yr)</span><span>0.76</span></div>
      <div class="wacc-row"><span>Equity Risk Premium</span><span>5.5%</span></div>
      <div class="wacc-row"><span>Cost of Equity</span><span>8.52%</span></div>
      <div class="wacc-row"><span>Pre-tax Cost of Debt</span><span>7.5%</span></div>
      <div class="wacc-row"><span>Effective Tax Rate (OFS)</span><span>8.75%</span></div>
      <div class="wacc-row"><span>Debt / Total Cap</span><span>27%</span></div>
      <div class="wacc-row wacc-total"><span>WACC</span><span class="accent">9.0%</span></div>
    `;
  }

  buildDCFCharts(model);
}

// Hook into existing chart refresh system
const _origRefreshCharts = typeof refreshCharts === 'function' ? refreshCharts : () => {};
window.refreshCharts = function() {
  _origRefreshCharts();
  initDCF();
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initDCF);
} else {
  initDCF();
}
