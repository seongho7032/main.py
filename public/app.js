let priceChart = null;
let searchTimer = null;
let activeSuggestion = -1;
let currentSuggestions = [];

const $ = (id) => document.getElementById(id);

function formatPrice(price, currency = 'USD') {
  if (price == null) return '-';
  if (currency === 'KRW') return Math.round(price).toLocaleString() + '원';
  return '$' + price.toFixed(2);
}

function showLoading(show) {
  $('loading').classList.toggle('hidden', !show);
  $('searchBtn').disabled = show;
}

function showError(msg) {
  const el = $('error');
  if (msg) {
    el.textContent = msg;
    el.classList.remove('hidden');
  } else {
    el.classList.add('hidden');
  }
}

function formatDayLabel(day) {
  if (day >= 1095) return '3년 후';
  if (day >= 730) return '2년 후';
  if (day >= 365) return '1년 후';
  if (day >= 180) return `${Math.round(day / 30)}개월 후`;
  return `${day}일 후`;
}

function getRecClass(rec) {
  if (rec === '매수 고려') return 'buy';
  if (rec === '매도 고려') return 'sell';
  if (rec === '약한 매수') return 'weak-buy';
  if (rec === '약한 매도') return 'weak-sell';
  return 'hold';
}

function renderResults(data) {
  const { quote, analysis, chart, currency } = data;

  $('stockName').textContent = quote.name;
  $('stockSymbol').textContent = quote.symbol;
  $('currentPrice').textContent = formatPrice(analysis.currentPrice, currency);

  const changeEl = $('priceChange');
  const isUp = quote.change >= 0;
  changeEl.textContent = `${isUp ? '+' : ''}${formatPrice(quote.change, currency)} (${quote.changePercent?.toFixed(2)}%)`;
  changeEl.className = 'change ' + (isUp ? 'up' : 'down');

  const recEl = $('recommendation');
  recEl.textContent = `추천: ${analysis.recommendation} (점수: ${analysis.overallScore > 0 ? '+' : ''}${analysis.overallScore} / 만점 +6)`;
  recEl.className = 'recommendation ' + getRecClass(analysis.recommendation);

  $('reason').textContent = analysis.reason || '-';

  $('trendValue').textContent = analysis.trend.trend;
  $('trendDetail').textContent = `SMA20: ${formatPrice(analysis.trend.sma20, currency)} / SMA50: ${formatPrice(analysis.trend.sma50, currency)}`;

  $('rsiValue').textContent = analysis.rsi.rsi?.toFixed(1) ?? '-';
  $('rsiDetail').textContent = analysis.rsi.signal;
  $('rsiFill').style.width = (analysis.rsi.rsi || 50) + '%';

  $('macdValue').textContent = analysis.macd.signalText;
  $('macdDetail').textContent = `Histogram: ${analysis.macd.histogram?.toFixed(4) ?? '-'}`;

  $('bbDetail').innerHTML =
    `상단: ${formatPrice(analysis.bollinger.upper, currency)}<br>` +
    `중간: ${formatPrice(analysis.bollinger.middle, currency)}<br>` +
    `하단: ${formatPrice(analysis.bollinger.lower, currency)}`;

  $('rmseValue').textContent = formatPrice(analysis.rmse, currency);
  $('scoreValue').textContent = (analysis.overallScore > 0 ? '+' : '') + analysis.overallScore;

  const predList = $('predictionsList');
  predList.innerHTML = analysis.predictions.map((p) => {
    const change = ((p.price - analysis.currentPrice) / analysis.currentPrice * 100);
    const isUp = change >= 0;
    return `<div class="prediction-item">
      <div class="day">${formatDayLabel(p.day)}</div>
      <div class="pred-price">${formatPrice(p.price, currency)}</div>
      <div class="pred-change ${isUp ? 'up' : 'down'}">${isUp ? '▲' : '▼'} ${Math.abs(change).toFixed(2)}%</div>
    </div>`;
  }).join('');

  renderChart(chart, currency, analysis.currentPrice);
  $('results').classList.remove('hidden');
}

function renderChart(chart, currency, currentPrice) {
  const ctx = $('priceChart').getContext('2d');
  const histLen = chart.closes.length;
  const allDates = chart.dates;

  const closeData = [...chart.closes, ...Array(chart.predictions.length).fill(null)];
  const sma20Data = [...chart.sma20, ...Array(chart.predictions.length).fill(null)];
  const predData = [...Array(histLen - 1).fill(null), chart.closes[histLen - 1],
    ...chart.predictions.map((p) => p.price)];

  const labels = allDates.map((d) => d.slice(5));

  if (priceChart) priceChart.destroy();

  priceChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: '종가',
          data: closeData,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.08)',
          fill: true,
          tension: 0.2,
          pointRadius: 0,
          borderWidth: 2,
        },
        {
          label: 'SMA 20',
          data: sma20Data,
          borderColor: '#eab308',
          borderWidth: 1.5,
          pointRadius: 0,
          tension: 0.2,
        },
        {
          label: '예측',
          data: predData,
          borderColor: '#a78bfa',
          borderDash: [6, 4],
          borderWidth: 2,
          pointRadius: 4,
          pointBackgroundColor: '#a78bfa',
          tension: 0.2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: '#8b9ab8', usePointStyle: true } },
        tooltip: {
          callbacks: {
            label(ctx) {
              if (ctx.parsed.y == null) return null;
              return ctx.dataset.label + ': ' + formatPrice(ctx.parsed.y, currency);
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#8b9ab8', maxTicksLimit: 10 },
          grid: { color: 'rgba(36, 48, 73, 0.5)' },
        },
        y: {
          ticks: {
            color: '#8b9ab8',
            callback: (v) => currency === 'KRW' ? (v / 1000).toFixed(0) + 'K' : '$' + v,
          },
          grid: { color: 'rgba(36, 48, 73, 0.5)' },
        },
      },
    },
  });
}

function hideSuggestions() {
  $('suggestions').classList.add('hidden');
  activeSuggestion = -1;
  currentSuggestions = [];
}

function showSuggestions(results) {
  const list = $('suggestions');
  currentSuggestions = results;

  if (!results.length) {
    hideSuggestions();
    return;
  }

  list.innerHTML = results.map((r, i) =>
    `<li data-index="${i}" data-symbol="${r.symbol}">
      <div class="suggestion-name">${r.name}</div>
      <div class="suggestion-meta">${r.symbol} · ${r.exchange}</div>
    </li>`
  ).join('');

  list.classList.remove('hidden');
}

async function fetchSuggestions(query) {
  if (query.length < 1) {
    hideSuggestions();
    return;
  }
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (res.ok) showSuggestions(data.results || []);
  } catch {
    hideSuggestions();
  }
}

function selectSuggestion(item) {
  $('symbolInput').value = item.name;
  hideSuggestions();
  analyze(item.symbol);
}

async function analyze(symbolOrName) {
  const days = $('predictDays').value;
  const query = symbolOrName || $('symbolInput').value.trim();
  if (!query) return;

  hideSuggestions();
  showError(null);
  showLoading(true);
  $('results').classList.add('hidden');

  try {
    const res = await fetch(`/api/analyze?symbol=${encodeURIComponent(query)}&days=${days}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '분석 실패');
    $('symbolInput').value = data.quote.name || data.symbol;
    renderResults(data);
  } catch (err) {
    showError(err.message);
  } finally {
    showLoading(false);
  }
}

async function loadQuickPicks() {
  try {
    const res = await fetch('/api/symbols');
    const symbols = await res.json();
    const container = $('quickPicks');
    container.innerHTML = Object.entries(symbols).map(([name, code]) =>
      `<button type="button" class="quick-pick" data-symbol="${code}">${name}</button>`
    ).join('');

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('.quick-pick');
      if (!btn) return;
      $('symbolInput').value = btn.dataset.symbol;
      analyze(btn.dataset.symbol);
    });
  } catch {}
}

$('symbolInput').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  const query = e.target.value.trim();
  searchTimer = setTimeout(() => fetchSuggestions(query), 300);
});

$('symbolInput').addEventListener('keydown', (e) => {
  const list = $('suggestions');
  const items = list.querySelectorAll('li');

  if (e.key === 'ArrowDown' && !list.classList.contains('hidden')) {
    e.preventDefault();
    activeSuggestion = Math.min(activeSuggestion + 1, items.length - 1);
    items.forEach((el, i) => el.classList.toggle('active', i === activeSuggestion));
  } else if (e.key === 'ArrowUp' && !list.classList.contains('hidden')) {
    e.preventDefault();
    activeSuggestion = Math.max(activeSuggestion - 1, 0);
    items.forEach((el, i) => el.classList.toggle('active', i === activeSuggestion));
  } else if (e.key === 'Enter' && activeSuggestion >= 0 && currentSuggestions[activeSuggestion]) {
    e.preventDefault();
    selectSuggestion(currentSuggestions[activeSuggestion]);
  } else if (e.key === 'Escape') {
    hideSuggestions();
  }
});

$('suggestions').addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  const item = currentSuggestions[parseInt(li.dataset.index)];
  if (item) selectSuggestion(item);
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-input-wrap')) hideSuggestions();
});

$('searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (activeSuggestion >= 0 && currentSuggestions[activeSuggestion]) {
    selectSuggestion(currentSuggestions[activeSuggestion]);
  } else {
    analyze();
  }
});

loadQuickPicks();
