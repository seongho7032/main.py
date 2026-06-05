import { fetchStockData, fetchQuote } from './dataFetcher.js';
import { analyzeAndPredict } from './predictor.js';

const SYMBOLS = {
  '삼성전자': '005930.KS',
  'SK하이닉스': '000660.KS',
  'NAVER': '035420.KS',
  '카카오': '035720.KS',
  '현대차': '005380.KS',
  'Apple': 'AAPL',
  'Tesla': 'TSLA',
  'NVIDIA': 'NVDA',
  'Microsoft': 'MSFT',
  'Google': 'GOOGL',
};

function formatPrice(price, currency = 'USD') {
  if (currency === 'KRW') return `${Math.round(price).toLocaleString()}원`;
  return `$${price.toFixed(2)}`;
}

function printHeader(text) {
  console.log('\n' + '='.repeat(50));
  console.log(`  ${text}`);
  console.log('='.repeat(50));
}

function printAnalysis(result, quote) {
  const currency = quote.currency || 'USD';

  printHeader(`${quote.name} (${quote.symbol}) 분석 결과`);

  console.log(`\n  현재가:     ${formatPrice(result.currentPrice, currency)}`);
  if (quote.change != null) {
    console.log(`  등락:       ${quote.change >= 0 ? '+' : ''}${formatPrice(quote.change, currency)} (${quote.changePercent?.toFixed(2)}%)`);
  }

  printHeader('기술적 지표');
  console.log(`  추세:       ${result.trend.trend} (SMA20: ${formatPrice(result.trend.sma20, currency)}, SMA50: ${formatPrice(result.trend.sma50, currency)})`);
  console.log(`  RSI(14):    ${result.rsi.rsi?.toFixed(1)} - ${result.rsi.signal}`);
  console.log(`  MACD:       ${result.macd.signalText}`);
  console.log(`  볼린저밴드: 상단 ${formatPrice(result.bollinger.upper, currency)} / 중간 ${formatPrice(result.bollinger.middle, currency)} / 하단 ${formatPrice(result.bollinger.lower, currency)}`);

  printHeader('가격 예측 (선형 회귀)');
  console.log(`  예측 오차(RMSE): ${formatPrice(result.rmse, currency)}`);
  console.log(`  추세 기울기:     ${result.slope >= 0 ? '상승' : '하락'} (${result.slope.toFixed(4)}/일)\n`);

  const formatDay = (day) => {
    if (day >= 1095) return '3년 후';
    if (day >= 730) return '2년 후';
    if (day >= 365) return '1년 후';
    if (day >= 180) return `${Math.round(day / 30)}개월 후`;
    return `${day}일 후`;
  };

  result.predictions.forEach((p) => {
    const change = ((p.price - result.currentPrice) / result.currentPrice * 100).toFixed(2);
    const arrow = change >= 0 ? '▲' : '▼';
    console.log(`  ${formatDay(p.day)}:  ${formatPrice(p.price, currency)}  ${arrow} ${change}%`);
  });

  printHeader('종합 판단');
  const scoreBar = '█'.repeat(Math.min(Math.abs(result.overallScore), 6)) + '░'.repeat(6 - Math.min(Math.abs(result.overallScore), 6));
  console.log(`  점수:       ${result.overallScore > 0 ? '+' : ''}${result.overallScore} / +6 [${scoreBar}]`);
  console.log(`  추천:       ${result.recommendation}`);
  console.log(`  한줄평:     ${result.reason}`);
  console.log('\n  ⚠️  이 분석은 참고용이며, 실제 투자 결정의 근거로 사용하지 마세요.\n');
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
  📈 주식 예측 프로그램

  사용법:
    node src/index.js <종목코드> [예측일수]

  예시:
    node src/index.js AAPL          # Apple 5일 예측
    node src/index.js 005930.KS 10  # 삼성전자 10일 예측
    node src/index.js 삼성전자       # 한글 이름으로 검색

  지원 종목 (한글):
    ${Object.keys(SYMBOLS).join(', ')}

  한국 주식: 종목코드.KS (코스피) / 종목코드.KQ (코스닥)
    `);
    return;
  }

  let symbol = args[0];
  const predictDays = parseInt(args[1]) || 5;

  if (SYMBOLS[symbol]) {
    symbol = SYMBOLS[symbol];
  }

  console.log(`\n  데이터를 가져오는 중... (${symbol})`);

  try {
    const [{ data }, quote] = await Promise.all([
      fetchStockData(symbol, 365),
      fetchQuote(symbol),
    ]);

    console.log(`  ${data.length}일치 데이터 로드 완료`);

    const result = analyzeAndPredict(data, predictDays);
    printAnalysis(result, quote);
  } catch (error) {
    console.error(`\n  ❌ 오류: ${error.message}\n`);
    process.exit(1);
  }
}

main();
