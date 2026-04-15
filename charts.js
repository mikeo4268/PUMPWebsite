/**
 * PUMP Pitch Deck — Chart.js Implementations
 * ProPetro Holding Corp. | Perplexity Stock Pitch Competition 2026
 *
 * Charts:
 *   1. revenueChart  — Revenue & EBITDA annual trend (2022–2027E)
 *   2. priceChart    — PUMP monthly price history (Jan 2024 – Mar 2026)
 */

/* ─── Helpers ─────────────────────────────────────────────────── */

/**
 * Read a CSS custom property from :root (works in both dark/light themes
 * because theme vars are set on <html>, which is in the scope of getComputedStyle).
 */
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Build a Chart.js-compatible color from the CSS palette each time a chart
 *  is re-rendered (after a theme toggle we call refreshCharts). */
function palette() {
  return {
    accent:    cssVar('--chart-1'),    // crude orange
    blue:      cssVar('--chart-2'),    // steel blue
    green:     cssVar('--chart-3'),    // positive green
    red:       cssVar('--chart-4'),    // negative red
    grid:      cssVar('--chart-grid'),
    text:      cssVar('--text-muted'),
    textMain:  cssVar('--text'),
    surface2:  cssVar('--surface-2'),
    border:    cssVar('--border'),
    accent_hl: cssVar('--accent-hl'),
  };
}

/* ─── Global Chart.js defaults ───────────────────────────────── */
Chart.defaults.font.family = "'Satoshi', 'Inter', sans-serif";
Chart.defaults.font.size   = 12;
Chart.defaults.animation   = { duration: 600, easing: 'easeInOutCubic' };

/* ─── Keep chart instances so we can destroy & rebuild on theme toggle ─ */
let revenueChartInstance = null;
let priceChartInstance   = null;

/* ═══════════════════════════════════════════════════════════════
   CHART 1 — Revenue & EBITDA Annual Bar/Line Combo
   Labels:  2022 | 2023 | 2024 | 2025 | 2026E | 2027E
   Revenue: $B    EBITDA: $M
════════════════════════════════════════════════════════════════ */

const REVENUE_LABELS  = ['2022', '2023', '2024', '2025', '2026E', '2027E'];
const REVENUE_DATA    = [1.28,   1.63,   1.44,   1.27,   1.23,    1.47 ];  // $B
const EBITDA_DATA     = [137,    302,    50,     208,    203,     312  ];  // $M
const EBITDA_IMPAIRED = [null,   null,   50,     null,   null,    null ];  // highlight 2024 crater

function buildRevenueChart() {
  const ctx = document.getElementById('revenueChart');
  if (!ctx) return;
  if (revenueChartInstance) revenueChartInstance.destroy();

  const p = palette();

  // Build gradient fills for bar chart
  const ctxCtx = ctx.getContext('2d');

  // Orange gradient for revenue bars
  const revGrad = ctxCtx.createLinearGradient(0, 0, 0, 260);
  revGrad.addColorStop(0,   p.accent + 'cc');
  revGrad.addColorStop(1,   p.accent + '22');

  // Grey/red for 2024 impairment bar
  const impGrad = ctxCtx.createLinearGradient(0, 0, 0, 260);
  impGrad.addColorStop(0,   p.red + 'aa');
  impGrad.addColorStop(1,   p.red + '22');

  // Bar colors: flag 2024 (index 2) as impairment year
  const barColors = REVENUE_LABELS.map((_, i) => i === 2 ? impGrad : revGrad);
  const barBorders = REVENUE_LABELS.map((_, i) => i === 2 ? p.red : p.accent);

  // EBITDA gradient (line fill)
  const ebitdaGrad = ctxCtx.createLinearGradient(0, 0, 0, 260);
  ebitdaGrad.addColorStop(0,   p.blue + '55');
  ebitdaGrad.addColorStop(1,   p.blue + '00');

  revenueChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: REVENUE_LABELS,
      datasets: [
        {
          // Revenue bars (left Y axis, $B)
          label: 'Revenue ($B)',
          data: REVENUE_DATA,
          backgroundColor: barColors,
          borderColor: barBorders,
          borderWidth: 1.5,
          borderRadius: 4,
          borderSkipped: 'bottom',
          yAxisID: 'yRev',
          order: 2,
        },
        {
          // EBITDA line (right Y axis, $M)
          type: 'line',
          label: 'Adj. EBITDA ($M)',
          data: EBITDA_DATA,
          borderColor: p.blue,
          backgroundColor: ebitdaGrad,
          borderWidth: 2.5,
          pointRadius: 5,
          pointHoverRadius: 7,
          pointBackgroundColor: EBITDA_DATA.map((_, i) => i === 2 ? p.red : p.blue),
          pointBorderColor: 'transparent',
          tension: 0.35,
          fill: true,
          yAxisID: 'yEBITDA',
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
          labels: {
            color: p.text,
            font: { size: 11, family: "'Satoshi', sans-serif" },
            boxWidth: 12,
            boxHeight: 12,
            padding: 16,
            usePointStyle: true,
          },
        },
        tooltip: {
          backgroundColor: p.surface2,
          borderColor: p.border,
          borderWidth: 1,
          titleColor: p.textMain,
          bodyColor: p.text,
          padding: 12,
          cornerRadius: 6,
          callbacks: {
            title(items) { return items[0].label; },
            label(item) {
              if (item.datasetIndex === 0) {
                return `  Revenue: $${item.raw.toFixed(2)}B`;
              } else {
                const yr = REVENUE_LABELS[item.dataIndex];
                const suffix = yr === '2024'
                  ? ' ← non-cash impairment (legacy diesel fleet)'
                  : '';
                return `  EBITDA: $${item.raw}M${suffix}`;
              }
            },
          },
        },
        // Annotation plugin not loaded — add a custom annotation via afterDraw
      },
      scales: {
        x: {
          grid: { color: p.grid, drawBorder: false },
          ticks: {
            color: p.text,
            font: { size: 11, family: "'JetBrains Mono', monospace", weight: '500' },
          },
          border: { color: p.border },
        },
        yRev: {
          type: 'linear',
          position: 'left',
          grid: { color: p.grid, drawBorder: false },
          ticks: {
            color: p.text,
            font: { size: 10 },
            callback: v => `$${v.toFixed(2)}B`,
            maxTicksLimit: 6,
          },
          border: { color: p.border },
          title: {
            display: true,
            text: 'Revenue ($B)',
            color: p.text,
            font: { size: 10 },
          },
        },
        yEBITDA: {
          type: 'linear',
          position: 'right',
          grid: { drawOnChartArea: false },
          ticks: {
            color: p.blue,
            font: { size: 10 },
            callback: v => `$${v}M`,
            maxTicksLimit: 6,
          },
          border: { color: p.border },
          title: {
            display: true,
            text: 'EBITDA ($M)',
            color: p.blue,
            font: { size: 10 },
          },
        },
      },
    },
    // Add a custom "impairment note" annotation after draw
    plugins: [{
      id: 'impairmentNote',
      afterDatasetsDraw(chart) {
        const { ctx: c, chartArea, scales } = chart;
        const x2024 = scales.x.getPixelForValue(2);  // index 2 = 2024
        const yTop  = chartArea.top + 8;

        c.save();
        c.font         = "500 10px 'Satoshi', sans-serif";
        c.fillStyle    = palette().red;
        c.textAlign    = 'center';
        c.fillText('⚠ impairment', x2024, yTop);
        c.restore();
      },
    }],
  });
}

/* ═══════════════════════════════════════════════════════════════
   CHART 2 — PUMP Price History (Jan 2024 – Mar 2026)
════════════════════════════════════════════════════════════════ */

const PRICE_LABELS = [
  'Jan 24','Feb 24','Mar 24','Apr 24','May 24','Jun 24',
  'Jul 24','Aug 24','Sep 24','Oct 24','Nov 24','Dec 24',
  'Jan 25','Feb 25','Mar 25','Apr 25','May 25','Jun 25',
  'Jul 25','Aug 25','Sep 25','Oct 25','Nov 25','Dec 25',
  'Jan 26','Feb 26','Mar 26',
];

const PRICE_DATA = [
  8.46, 7.40, 8.08, 8.72, 9.58, 8.67,
  9.59, 7.94, 7.66, 6.91, 8.40, 9.33,
  8.88, 8.44, 7.35, 4.98, 5.40, 5.97,
  5.36, 5.10, 5.24, 10.38, 9.57, 9.51,
  11.49, 12.13, 14.41,
];

// Key narrative events to label
const PRICE_EVENTS = [
  { idx: 15, label: 'Apr 25\nTariff crash', color: null },   // trough $4.98
  { idx: 21, label: 'Oct 25\nPROPWR DC contract', color: null },  // spike $10.38
  { idx: 24, label: 'Jan 26\n$163M equity raise', color: null },
  { idx: 26, label: 'Mar 26\n$14.41 ← current', color: null },
];

function buildPriceChart() {
  const ctx = document.getElementById('priceChart');
  if (!ctx) return;
  if (priceChartInstance) priceChartInstance.destroy();

  const p = palette();
  const ctxCtx = ctx.getContext('2d');

  // Gradient fill under line
  const priceGrad = ctxCtx.createLinearGradient(0, 0, 0, 280);
  priceGrad.addColorStop(0,   p.accent + '44');
  priceGrad.addColorStop(0.6, p.accent + '11');
  priceGrad.addColorStop(1,   p.accent + '00');

  // Per-point styling — trough (idx 15) = red, Oct recovery (idx 21) = green, current (idx 26) = accent
  const pointColors = PRICE_DATA.map((_, i) => {
    if (i === 15) return p.red;
    if (i === 21) return p.green;
    if (i === 26) return p.accent;
    return 'transparent';
  });
  const pointRadius = PRICE_DATA.map((_, i) => {
    return (i === 15 || i === 21 || i === 24 || i === 26) ? 6 : 3;
  });
  const pointBorder = PRICE_DATA.map((_, i) => {
    if (i === 15) return p.red;
    if (i === 21) return p.green;
    if (i === 26) return p.accent;
    return p.accent + '66';
  });

  priceChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: PRICE_LABELS,
      datasets: [{
        label: 'PUMP Price (USD)',
        data: PRICE_DATA,
        borderColor: p.accent,
        backgroundColor: priceGrad,
        borderWidth: 2,
        pointRadius: pointRadius,
        pointHoverRadius: 8,
        pointBackgroundColor: pointColors,
        pointBorderColor: pointBorder,
        pointBorderWidth: 2,
        tension: 0.3,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: p.surface2,
          borderColor: p.border,
          borderWidth: 1,
          titleColor: p.textMain,
          bodyColor: p.text,
          padding: 12,
          cornerRadius: 6,
          callbacks: {
            label(item) {
              const labels = {
                15: '← Apr 2025 tariff-shock trough',
                21: '← Oct 2025: PROPWR data center contract',
                24: '← Jan 2026: $163M equity offering',
                26: '← Current price (Mar 31, 2026)',
              };
              const note = labels[item.dataIndex] ? `  ${labels[item.dataIndex]}` : '';
              return [`  $${item.raw.toFixed(2)}`, note].filter(Boolean);
            },
          },
        },
      },
      scales: {
        x: {
          grid: { color: p.grid, drawBorder: false },
          ticks: {
            color: p.text,
            font: { size: 10, family: "'JetBrains Mono', monospace" },
            maxRotation: 45,
            autoSkip: true,
            maxTicksLimit: 14,
          },
          border: { color: p.border },
        },
        y: {
          grid: { color: p.grid, drawBorder: false },
          min: 3,
          max: 17,
          ticks: {
            color: p.text,
            font: { size: 10 },
            callback: v => `$${v.toFixed(0)}`,
            maxTicksLimit: 7,
          },
          border: { color: p.border },
          title: {
            display: true,
            text: 'Price (USD)',
            color: p.text,
            font: { size: 10 },
          },
        },
      },
    },
    // Annotation plugin for narrative callouts (drawn manually)
    plugins: [{
      id: 'priceAnnotations',
      afterDatasetsDraw(chart) {
        const { ctx: c, scales } = chart;
        const p2 = palette();

        const annotations = [
          {
            idx: 15, price: 4.98,
            text: ['$4.98', 'Tariff trough'],
            color: p2.red,
            yOffset: 28,
            xOffset: 0,
          },
          {
            idx: 21, price: 10.38,
            text: ['$10.38', 'DC contract'],
            color: p2.green,
            yOffset: -36,
            xOffset: 0,
          },
          {
            idx: 26, price: 14.41,
            text: ['$14.41', 'Today'],
            color: p2.accent,
            yOffset: -36,
            xOffset: -10,
          },
        ];

        annotations.forEach(a => {
          const x = scales.x.getPixelForValue(a.idx);
          const y = scales.y.getPixelForValue(a.price);

          c.save();

          // Draw connector line
          c.beginPath();
          c.strokeStyle = a.color + 'aa';
          c.lineWidth = 1;
          c.setLineDash([3, 3]);
          c.moveTo(x, y);
          c.lineTo(x + a.xOffset, y + a.yOffset);
          c.stroke();
          c.setLineDash([]);

          // Label background
          const labelY = y + a.yOffset;
          const labelX = x + a.xOffset;
          c.font = "700 10.5px 'Satoshi', sans-serif";
          const w1 = c.measureText(a.text[0]).width;
          c.font = "400 9.5px 'Satoshi', sans-serif";
          const w2 = c.measureText(a.text[1]).width;
          const boxW = Math.max(w1, w2) + 14;
          const boxH = 32;

          c.fillStyle = p2.surface2 + 'ee';
          c.strokeStyle = a.color + 'aa';
          c.lineWidth = 1;
          roundRect(c, labelX - boxW / 2, labelY - boxH / 2, boxW, boxH, 4);
          c.fill();
          c.stroke();

          // Label text
          c.fillStyle = a.color;
          c.font = "700 10.5px 'Satoshi', sans-serif";
          c.textAlign = 'center';
          c.fillText(a.text[0], labelX, labelY - 5);
          c.fillStyle = p2.text;
          c.font = "400 9.5px 'Satoshi', sans-serif";
          c.fillText(a.text[1], labelX, labelY + 8);

          c.restore();
        });
      },
    }],
  });
}

/* ─── roundRect polyfill for annotation boxes ─────────────────── */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}

/* ─── Init on DOM ready ───────────────────────────────────────── */
function initCharts() {
  buildRevenueChart();
  buildPriceChart();
}

/* ─── Re-build on theme toggle ────────────────────────────────── */
function refreshCharts() {
  buildRevenueChart();
  buildPriceChart();
}

// Watch for data-theme attribute changes on <html>
const htmlEl = document.documentElement;
const themeObserver = new MutationObserver((mutations) => {
  mutations.forEach(m => {
    if (m.attributeName === 'data-theme') {
      // Small delay to let CSS variables settle
      setTimeout(refreshCharts, 50);
    }
  });
});
themeObserver.observe(htmlEl, { attributes: true });

// Run on DOMContentLoaded (script is deferred by position — after canvases exist)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCharts);
} else {
  initCharts();
}
