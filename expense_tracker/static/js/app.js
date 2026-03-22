/**
 * app.js — Frontend controller for Expensio.
 * Handles: navigation, API calls, Chart.js rendering, filtering, form submission.
 * No frameworks — vanilla JS only.
 */

// ── Category color palette (matches CSS .c0–.c9) ─────────────────────────
const CAT_COLORS = [
  '#c9a84c','#5c8fcc','#7ebb7e','#cc6b5c',
  '#9b7ecc','#cc9e5c','#5cbccc','#cc5c91',
  '#7e9ecc','#a8cc7e',
];

// ── State ─────────────────────────────────────────────────────────────────
let pieChart = null, barChart = null, catBarChart = null, lineChart = null;
let currentData = { expenses: [], total: 0, breakdown: {}, monthly: {}, count: 0 };

// ── Format currency ───────────────────────────────────────────────────────
const fmt = (n) => '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Toast notification ────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => { t.className = `toast ${type} hide`; }, 2800);
}

// ── Navigation ────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('view-' + btn.dataset.view).classList.add('active');
    if (btn.dataset.view === 'analytics') renderAnalytics();
  });
});

// ── Fetch data from API ───────────────────────────────────────────────────
async function fetchData(startDate = '', endDate = '') {
  let url = '/api/expenses';
  const params = [];
  if (startDate) params.push('start_date=' + startDate);
  if (endDate)   params.push('end_date=' + endDate);
  if (params.length) url += '?' + params.join('&');

  try {
    const res = await fetch(url);
    currentData = await res.json();
    renderDashboard();
    renderHistory(currentData.expenses);
  } catch (e) {
    showToast('Failed to load data.', 'error');
  }
}

// ── Render Dashboard ──────────────────────────────────────────────────────
function renderDashboard() {
  const { expenses, total, breakdown, monthly, count } = currentData;

  // KPIs
  document.getElementById('kpiTotal').textContent = fmt(total);
  document.getElementById('kpiCount').textContent = count + ' transaction' + (count !== 1 ? 's' : '');

  // Top category
  let topCat = '—', topAmt = 0;
  for (const [cat, amt] of Object.entries(breakdown)) {
    if (amt > topAmt) { topAmt = amt; topCat = cat; }
  }
  document.getElementById('kpiTopCat').textContent = topCat;
  document.getElementById('kpiTopAmt').textContent = topCat !== '—' ? fmt(topAmt) : '';

  // This month
  const now = new Date();
  const thisMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const monthTotal = monthly[thisMonth] || 0;
  document.getElementById('kpiMonth').textContent = fmt(monthTotal);

  // Avg per day (based on date range of expenses)
  let avgDay = 0;
  if (expenses.length > 0) {
    const dates = expenses.map(e => new Date(e.date)).filter(d => !isNaN(d));
    if (dates.length > 1) {
      const minD = new Date(Math.min(...dates));
      const maxD = new Date(Math.max(...dates));
      const days = Math.max(1, Math.ceil((maxD - minD) / 86400000) + 1);
      avgDay = total / days;
    } else {
      avgDay = total;
    }
  }
  document.getElementById('kpiAvg').textContent = fmt(avgDay);

  renderPieChart(breakdown);
  renderBarChart(monthly);
  renderRecentList(expenses.slice(0, 8));
}

// ── Pie Chart ─────────────────────────────────────────────────────────────
function renderPieChart(breakdown) {
  const labels = Object.keys(breakdown);
  const values = Object.values(breakdown);
  const colors = labels.map((_, i) => CAT_COLORS[i % CAT_COLORS.length]);

  if (pieChart) pieChart.destroy();
  const ctx = document.getElementById('pieChart').getContext('2d');
  pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data: values, backgroundColor: colors, borderColor: '#141416', borderWidth: 3, hoverBorderWidth: 0 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#7a7672', font: { family: 'DM Sans', size: 12 }, padding: 12, boxWidth: 10, boxHeight: 10 }
        },
        tooltip: {
          callbacks: {
            label: ctx => ' ' + ctx.label + ': ' + fmt(ctx.parsed)
          },
          backgroundColor: '#1a1a1e', borderColor: 'rgba(255,255,255,0.07)', borderWidth: 1,
          titleColor: '#e8e4dc', bodyColor: '#c9a84c',
          padding: 12, cornerRadius: 8,
        }
      }
    }
  });
}

// ── Bar Chart (Monthly) ───────────────────────────────────────────────────
function renderBarChart(monthly) {
  const labels = Object.keys(monthly).map(m => {
    const [y, mo] = m.split('-');
    return new Date(y, mo - 1).toLocaleString('default', { month: 'short', year: '2-digit' });
  });
  const values = Object.values(monthly);

  if (barChart) barChart.destroy();
  const ctx = document.getElementById('barChart').getContext('2d');
  barChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Spending',
        data: values,
        backgroundColor: 'rgba(201,168,76,0.25)',
        borderColor: '#c9a84c',
        borderWidth: 2,
        borderRadius: 6,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: { label: ctx => ' ' + fmt(ctx.parsed.y) },
          backgroundColor: '#1a1a1e', borderColor: 'rgba(255,255,255,0.07)', borderWidth: 1,
          titleColor: '#e8e4dc', bodyColor: '#c9a84c', padding: 12, cornerRadius: 8,
        }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#7a7672', font: { family: 'DM Sans', size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#7a7672', font: { family: 'DM Sans', size: 11 }, callback: v => '₹' + v.toLocaleString('en-IN') } }
      }
    }
  });
}

// ── Transaction Item HTML ─────────────────────────────────────────────────
function txHTML(exp, catIdx) {
  const color = CAT_COLORS[catIdx % CAT_COLORS.length];
  const desc = exp.description || exp.category;
  const date = new Date(exp.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  return `
    <div class="tx-item" data-id="${exp.id}">
      <span class="tx-dot" style="background:${color}"></span>
      <div class="tx-info">
        <div class="tx-desc">${escHtml(desc)}</div>
        <div class="tx-meta">${date} &nbsp;·&nbsp; <span class="tx-cat">${escHtml(exp.category)}</span></div>
      </div>
      <span class="tx-amount">${fmt(exp.amount)}</span>
      <button class="tx-delete" title="Delete" onclick="deleteExpense('${exp.id}')">
        <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>`;
}

function emptyHTML(msg = 'No transactions found') {
  return `<div class="empty-state"><div class="empty-icon">◈</div><p>${msg}</p></div>`;
}

// ── Render Recent List ────────────────────────────────────────────────────
function renderRecentList(expenses) {
  const el = document.getElementById('recentList');
  if (!expenses.length) { el.innerHTML = emptyHTML('No expenses yet — add your first one!'); return; }
  const cats = [...new Set(currentData.expenses.map(e => e.category))];
  el.innerHTML = expenses.map(exp => txHTML(exp, cats.indexOf(exp.category))).join('');
}

// ── Render History ────────────────────────────────────────────────────────
function renderHistory(expenses) {
  const el = document.getElementById('historyList');
  if (!expenses.length) { el.innerHTML = emptyHTML(); return; }
  const cats = [...new Set(expenses.map(e => e.category))];
  el.innerHTML = expenses.map(exp => txHTML(exp, cats.indexOf(exp.category))).join('');
}

// ── Render Analytics ──────────────────────────────────────────────────────
function renderAnalytics() {
  const { breakdown, monthly, total } = currentData;
  const labels = Object.keys(breakdown);
  const values = Object.values(breakdown);
  const colors = labels.map((_, i) => CAT_COLORS[i % CAT_COLORS.length]);

  // Category Bar Chart
  if (catBarChart) catBarChart.destroy();
  const ctx1 = document.getElementById('catBarChart').getContext('2d');
  catBarChart = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data: values, backgroundColor: colors.map(c => c + '55'), borderColor: colors,
        borderWidth: 2, borderRadius: 6, borderSkipped: false,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + fmt(ctx.parsed.x) }, backgroundColor: '#1a1a1e', borderColor: 'rgba(255,255,255,0.07)', borderWidth: 1, titleColor: '#e8e4dc', bodyColor: '#c9a84c', padding: 12, cornerRadius: 8 }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#7a7672', font: { family: 'DM Sans', size: 11 }, callback: v => '₹' + v.toLocaleString('en-IN') } },
        y: { grid: { display: false }, ticks: { color: '#e8e4dc', font: { family: 'DM Sans', size: 12 } } }
      }
    }
  });

  // Line Chart
  const mLabels = Object.keys(monthly).map(m => {
    const [y, mo] = m.split('-');
    return new Date(y, mo - 1).toLocaleString('default', { month: 'short', year: '2-digit' });
  });
  if (lineChart) lineChart.destroy();
  const ctx2 = document.getElementById('lineChart').getContext('2d');
  lineChart = new Chart(ctx2, {
    type: 'line',
    data: {
      labels: mLabels,
      datasets: [{
        label: 'Monthly Spending',
        data: Object.values(monthly),
        borderColor: '#c9a84c', backgroundColor: 'rgba(201,168,76,0.08)',
        borderWidth: 2.5, pointBackgroundColor: '#c9a84c', pointRadius: 4, pointHoverRadius: 6,
        tension: 0.35, fill: true,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ' + fmt(ctx.parsed.y) }, backgroundColor: '#1a1a1e', borderColor: 'rgba(255,255,255,0.07)', borderWidth: 1, titleColor: '#e8e4dc', bodyColor: '#c9a84c', padding: 12, cornerRadius: 8 }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#7a7672', font: { family: 'DM Sans', size: 11 } } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#7a7672', font: { family: 'DM Sans', size: 11 }, callback: v => '₹' + v.toLocaleString('en-IN') } }
      }
    }
  });

  // Category progress table
  const catEl = document.getElementById('catTable');
  if (!labels.length) { catEl.innerHTML = emptyHTML('No data yet'); return; }
  const max = Math.max(...values);
  catEl.innerHTML = labels.map((cat, i) => {
    const pct = total > 0 ? ((values[i] / total) * 100).toFixed(1) : 0;
    const barW = max > 0 ? ((values[i] / max) * 100).toFixed(1) : 0;
    return `<div class="cat-row">
      <span class="cat-name">${escHtml(cat)}</span>
      <div class="cat-bar-wrap"><div class="cat-bar" style="width:${barW}%;background:${colors[i]}"></div></div>
      <span class="cat-amt">${fmt(values[i])}</span>
      <span class="cat-pct">${pct}%</span>
    </div>`;
  }).join('');
}

// ── Delete Expense ────────────────────────────────────────────────────────
async function deleteExpense(id) {
  if (!confirm('Delete this expense?')) return;
  try {
    const res = await fetch('/api/expenses/' + id, { method: 'DELETE' });
    if (res.ok) {
      showToast('Expense deleted.', 'success');
      fetchData();
    } else {
      showToast('Delete failed.', 'error');
    }
  } catch {
    showToast('Network error.', 'error');
  }
}

// ── Load Categories in Form ───────────────────────────────────────────────
async function loadCategories() {
  const res = await fetch('/api/categories');
  const { categories } = await res.json();
  const sel = document.getElementById('fCategory');
  sel.innerHTML = '<option value="">Select category…</option>' +
    categories.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
}

// ── Add Expense Form ──────────────────────────────────────────────────────
document.getElementById('fDate').valueAsDate = new Date();

document.getElementById('submitExpense').addEventListener('click', async () => {
  const alert = document.getElementById('formAlert');
  alert.className = 'alert hidden';

  const body = {
    amount: document.getElementById('fAmount').value,
    category: document.getElementById('fCategory').value,
    date: document.getElementById('fDate').value,
    description: document.getElementById('fDesc').value,
  };

  try {
    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      alert.textContent = data.error || 'Something went wrong.';
      alert.className = 'alert error';
      return;
    }
    alert.textContent = 'Expense added successfully!';
    alert.className = 'alert success';
    document.getElementById('fAmount').value = '';
    document.getElementById('fDesc').value = '';
    document.getElementById('fCategory').value = '';
    document.getElementById('fDate').valueAsDate = new Date();
    showToast('Expense added!');
    fetchData();
    loadCategories();
  } catch {
    alert.textContent = 'Network error.';
    alert.className = 'alert error';
  }
});

// ── Filters ───────────────────────────────────────────────────────────────
document.getElementById('applyFilter').addEventListener('click', () =>
  fetchData(document.getElementById('filterStart').value, document.getElementById('filterEnd').value));
document.getElementById('resetFilter').addEventListener('click', () => {
  document.getElementById('filterStart').value = '';
  document.getElementById('filterEnd').value = '';
  fetchData();
});
document.getElementById('hApplyFilter').addEventListener('click', () =>
  fetchData(document.getElementById('hFilterStart').value, document.getElementById('hFilterEnd').value));
document.getElementById('hResetFilter').addEventListener('click', () => {
  document.getElementById('hFilterStart').value = '';
  document.getElementById('hFilterEnd').value = '';
  fetchData();
});

// ── Export CSV ────────────────────────────────────────────────────────────
document.getElementById('exportCsv').addEventListener('click', () => {
  window.location.href = '/api/export/csv';
});

// ── Utility ───────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Boot ──────────────────────────────────────────────────────────────────
fetchData();
loadCategories();
