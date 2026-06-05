import { sma, ema, rsi, macd, bollingerBands } from './indicators.js';

const MILESTONES = [1, 3, 5, 7, 14, 30, 60, 90, 120, 180, 270, 365, 545, 730, 915, 1095];

export function getMilestones(totalDays) {
  const days = MILESTONES.filter((d) => d <= totalDays);
  if (days.length === 0 || days[days.length - 1] !== totalDays) {
    days.push(totalDays);
  }
  return [...new Set(days)].sort((a, b) => a - b);
}

export function formatDayLabel(day) {
  if (day >= 1095) return '3년 후';
  if (day >= 730) return '2년 후';
  if (day >= 365) return '1년 후';
  if (day >= 180) return `${Math.round(day / 30)}개월 후`;
  return `${day}일 후`;
}

export function linearRegressionPredict(prices, daysAhead = 5) {
  const n = prices.length;
  const x = Array.from({ length: n }, (_, i) => i);
  const y = prices;

  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((sum, xi, i) => sum + xi * y[i], 0);
  const sumX2 = x.reduce((sum, xi) => sum + xi * xi, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  const allPredictions = [];
  for (let i = 1; i <= daysAhead; i++) {
    allPredictions.push({
      day: i,
      price: Math.max(0, slope * (n - 1 + i) + intercept),
    });
  }

  const milestones = getMilestones(daysAhead);
  const predictions = milestones.map((day) => allPredictions[day - 1]);

  const residuals = y.map((yi, i) => yi - (slope * i + intercept));
  const mse = residuals.reduce((sum, r) => sum + r * r, 0) / n;
  const rmse = Math.sqrt(mse);

  return { predictions, allPredictions, slope, intercept, rmse };
}

export function trendAnalysis(prices) {
  const sma20 = sma(prices, 20);
  const sma50 = sma(prices, 50);
  const ema12 = ema(prices, 12);

  const last = prices.length - 1;
  const currentPrice = prices[last];
  const currentSma20 = sma20[last];
  const currentSma50 = sma50[last];
  const currentEma12 = ema12[last];

  let trend = '중립';
  let score = 0;

  if (currentSma20 && currentSma50) {
    if (currentSma20 > currentSma50) { score += 1; trend = '상승'; }
    else { score -= 1; trend = '하락'; }
  }

  if (currentPrice > currentSma20) score += 1;
  else score -= 1;

  if (currentPrice > currentEma12) score += 1;
  else score -= 1;

  return {
    trend, score,
    sma20: currentSma20, sma50: currentSma50, ema12: currentEma12,
    goldenCross: currentSma20 > currentSma50,
    deathCross: currentSma20 < currentSma50,
  };
}

export function rsiSignal(prices) {
  const rsiValues = rsi(prices);
  const lastRsi = rsiValues[rsiValues.length - 1];

  let signal = '중립';
  if (lastRsi > 70) signal = '과매수 (매도 고려)';
  else if (lastRsi < 30) signal = '과매도 (매수 고려)';

  return { rsi: lastRsi, signal };
}

export function macdSignal(prices) {
  const { macdLine, signal, histogram } = macd(prices);
  const last = prices.length - 1;
  const prev = last - 1;

  const currentHist = histogram[last];
  const prevHist = histogram[prev];

  let signalText = '중립';
  if (currentHist > 0 && prevHist <= 0) signalText = '매수 신호 (골든크로스)';
  else if (currentHist < 0 && prevHist >= 0) signalText = '매도 신호 (데드크로스)';
  else if (currentHist > 0) signalText = '상승 모멘텀';
  else signalText = '하락 모멘텀';

  return {
    macd: macdLine[last], signal: signal[last],
    histogram: currentHist, signalText,
  };
}

export function buildReason(trend, rsiResult, macdResult, recommendation) {
  const parts = [];

  if (trend.goldenCross) parts.push('이평선 골든크로스');
  else if (trend.deathCross) parts.push('이평선 데드크로스');
  else parts.push(`${trend.trend} 추세`);

  if (rsiResult.rsi < 30) parts.push('RSI 과매도');
  else if (rsiResult.rsi > 70) parts.push('RSI 과매수');
  else parts.push(`RSI ${rsiResult.rsi?.toFixed(0)}`);

  if (macdResult.signalText.includes('매수')) parts.push('MACD 매수 신호');
  else if (macdResult.signalText.includes('매도')) parts.push('MACD 매도 신호');
  else if (macdResult.histogram > 0) parts.push('MACD 상승세');
  else parts.push('MACD 하락세');

  return `${parts.join(' · ')} 기반 ${recommendation}`;
}

export function analyzeAndPredict(data, predictDays = 5) {
  const closes = data.map((d) => d.close);
  const { predictions, allPredictions, slope, rmse } = linearRegressionPredict(closes, predictDays);
  const trend = trendAnalysis(closes);
  const rsiResult = rsiSignal(closes);
  const macdResult = macdSignal(closes);
  const bb = bollingerBands(closes);
  const last = closes.length - 1;

  let overallScore = trend.score;
  if (rsiResult.rsi < 30) overallScore += 2;
  else if (rsiResult.rsi > 70) overallScore -= 2;
  if (macdResult.histogram > 0) overallScore += 1;
  else overallScore -= 1;

  let recommendation = '관망';
  if (overallScore >= 3) recommendation = '매수 고려';
  else if (overallScore <= -3) recommendation = '매도 고려';
  else if (overallScore >= 1) recommendation = '약한 매수';
  else if (overallScore <= -1) recommendation = '약한 매도';

  const reason = buildReason(trend, rsiResult, macdResult, recommendation);

  return {
    currentPrice: closes[last], predictions, allPredictions, slope, rmse,
    trend, rsi: rsiResult, macd: macdResult,
    bollinger: { upper: bb.upper[last], middle: bb.middle[last], lower: bb.lower[last] },
    overallScore, recommendation, reason,
    predictDays,
  };
}
