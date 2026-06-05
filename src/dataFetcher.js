const BASE_URL = 'https://query1.finance.yahoo.com';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json,text/plain,*/*',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function getCrumb() {
  const res = await fetch('https://finance.yahoo.com/quote/AAPL', {
    headers: HEADERS,
    redirect: 'follow',
  });
  const html = await res.text();
  const match = html.match(/"crumb":"([^"]+)"/);
  if (match) return match[1].replace(/\\u002F/g, '/');
  return null;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`API 요청 실패 (${res.status}): ${text.slice(0, 100)}`);
  }
  return res.json();
}

export async function fetchStockData(symbol, days = 365) {
  const end = Math.floor(Date.now() / 1000);
  const start = end - days * 86400;

  let url = `${BASE_URL}/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${start}&period2=${end}&interval=1d&includePrePost=false`;

  let json;
  try {
    json = await fetchJson(url);
  } catch {
    const crumb = await getCrumb();
    if (crumb) {
      url += `&crumb=${encodeURIComponent(crumb)}`;
      json = await fetchJson(url);
    } else {
      throw new Error('Yahoo Finance API에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.');
    }
  }

  const result = json?.chart?.result?.[0];
  if (!result) {
    throw new Error(`'${symbol}' 종목 데이터를 찾을 수 없습니다. 종목 코드를 확인해주세요.`);
  }

  const timestamps = result.timestamp || [];
  const quote = result.indicators?.quote?.[0] || {};
  const currency = result.meta?.currency || 'USD';

  const data = timestamps
    .map((ts, i) => ({
      date: new Date(ts * 1000).toISOString().split('T')[0],
      open: quote.open?.[i],
      high: quote.high?.[i],
      low: quote.low?.[i],
      close: quote.close?.[i],
      volume: quote.volume?.[i],
    }))
    .filter((d) => d.close != null)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (data.length === 0) {
    throw new Error(`'${symbol}' 종목의 유효한 가격 데이터가 없습니다.`);
  }

  return { data, currency };
}

export async function fetchQuote(symbol) {
  const end = Math.floor(Date.now() / 1000);
  const start = end - 7 * 86400;
  const url = `${BASE_URL}/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${start}&period2=${end}&interval=1d`;

  const json = await fetchJson(url);
  const result = json?.chart?.result?.[0];
  if (!result) {
    throw new Error(`'${symbol}' 종목 정보를 찾을 수 없습니다.`);
  }

  const meta = result.meta;
  const closes = result.indicators?.quote?.[0]?.close?.filter((c) => c != null) || [];
  const lastClose = closes[closes.length - 1];
  const prevClose = closes[closes.length - 2] || meta.chartPreviousClose;
  const change = lastClose - prevClose;
  const changePercent = (change / prevClose) * 100;

  return {
    symbol: meta.symbol,
    name: meta.shortName || meta.longName || symbol,
    price: meta.regularMarketPrice || lastClose,
    currency: meta.currency,
    change,
    changePercent,
  };
}

export async function searchStocks(query, limit = 10) {
  if (!query || query.trim().length < 1) return [];

  try {
    const url = `${BASE_URL}/v1/finance/search?q=${encodeURIComponent(query.trim())}&quotesCount=${limit}&newsCount=0&listsCount=0`;
    const json = await fetchJson(url);
    const quotes = json?.quotes || [];
    const hasKorean = /[가-힣]/.test(query);

    return quotes
      .filter((q) => q.symbol && (q.quoteType === 'EQUITY' || q.quoteType === 'ETF'))
      .map((q) => ({
        symbol: q.symbol,
        name: q.shortname || q.longname || q.symbol,
        exchange: q.exchange || q.exchDisp || '',
        type: q.quoteType,
        isKorean: q.symbol.endsWith('.KS') || q.symbol.endsWith('.KQ'),
      }))
      .sort((a, b) => {
        if (hasKorean) return (b.isKorean ? 1 : 0) - (a.isKorean ? 1 : 0);
        return 0;
      });
  } catch {
    return [];
  }
}

