import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchStockData, fetchQuote, searchStocks } from './dataFetcher.js';
import { analyzeAndPredict } from './predictor.js';
import { sma, bollingerBands } from './indicators.js';
import { resolveSymbol, isTickerLike, SYMBOLS } from './symbols.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PORT = process.env.PORT || 3000;
const MAX_PREDICT_DAYS = 1095;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res) {
  let filePath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  filePath = path.join(PUBLIC_DIR, filePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

function getChartSampleInterval(predictDays) {
  if (predictDays <= 30) return 1;
  if (predictDays <= 180) return 7;
  if (predictDays <= 365) return 14;
  return 30;
}

function buildChartData(data, predictDays) {
  const closes = data.map((d) => d.close);
  const dates = data.map((d) => d.date);
  const sma20 = sma(closes, 20);
  const sma50 = sma(closes, 50);
  const bb = bollingerBands(closes);

  const lastDate = new Date(dates[dates.length - 1]);
  const { allPredictions } = analyzeAndPredict(data, predictDays);

  const interval = getChartSampleInterval(predictDays);
  const sampled = allPredictions.filter((p) => p.day % interval === 0 || p.day === predictDays);

  const predDates = sampled.map((p) => {
    const d = new Date(lastDate);
    d.setDate(d.getDate() + p.day);
    return d.toISOString().split('T')[0];
  });

  return {
    dates: [...dates, ...predDates],
    closes,
    sma20,
    sma50,
    bollinger: { upper: bb.upper, middle: bb.middle, lower: bb.lower },
    predictions: sampled.map((p, i) => ({
      day: p.day,
      date: predDates[i],
      price: p.price,
    })),
  };
}

async function resolveSymbolInput(input) {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('종목명 또는 종목 코드를 입력해주세요.');

  if (isTickerLike(trimmed)) return resolveSymbol(trimmed);

  const results = await searchStocks(trimmed, 5);
  if (!results.length) {
    throw new Error(`'${trimmed}' 검색 결과가 없습니다. 다른 키워드로 시도해주세요.`);
  }
  return results[0].symbol;
}

async function handleAnalyze(url) {
  const params = url.searchParams;
  const rawInput = params.get('symbol') || '';
  const symbol = await resolveSymbolInput(rawInput);
  const days = Math.min(Math.max(parseInt(params.get('days')) || 5, 1), MAX_PREDICT_DAYS);

  const historyDays = Math.max(365, Math.min(days + 365, 1095));
  const [{ data, currency }, quote] = await Promise.all([
    fetchStockData(symbol, historyDays),
    fetchQuote(symbol),
  ]);

  const analysis = analyzeAndPredict(data, days);
  const chart = buildChartData(data, days);

  return {
    symbol,
    currency: quote.currency || currency,
    quote,
    analysis,
    chart,
    dataPoints: data.length,
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/api/symbols') {
    sendJson(res, 200, SYMBOLS);
    return;
  }

  if (url.pathname === '/api/search') {
    const q = url.searchParams.get('q') || '';
    try {
      const results = await searchStocks(q, 10);
      sendJson(res, 200, { results });
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  if (url.pathname === '/api/analyze') {
    try {
      const result = await handleAnalyze(url);
      sendJson(res, 200, result);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`\n  Stock Predictor Web`);
  console.log(`  http://localhost:${PORT}\n`);
});
