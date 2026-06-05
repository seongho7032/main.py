export const SYMBOLS = {
  '삼성전자': '005930.KS',
  'SK하이닉스': '000660.KS',
  'NAVER': '035420.KS',
  '네이버': '035420.KS',
  '카카오': '035720.KS',
  '카카오뱅크': '323410.KS',
  '현대차': '005380.KS',
  '현대자동차': '005380.KS',
  '현대모비스': '012330.KS',
  'LG화학': '051910.KS',
  'LG전자': '066570.KS',
  '기아': '000270.KS',
  '셀트리온': '068270.KS',
  'POSCO': '005490.KS',
  '포스코': '005490.KS',
  'Apple': 'AAPL',
  '애플': 'AAPL',
  'Tesla': 'TSLA',
  '테슬라': 'TSLA',
  'NVIDIA': 'NVDA',
  '엔비디아': 'NVDA',
  'Microsoft': 'MSFT',
  '마이크로소프트': 'MSFT',
  'Google': 'GOOGL',
  '구글': 'GOOGL',
  'Amazon': 'AMZN',
  '아마존': 'AMZN',
  'Meta': 'META',
  '메타': 'META',
};

export function resolveSymbol(input) {
  const trimmed = input.trim();
  if (!trimmed) return '';

  if (SYMBOLS[trimmed]) return SYMBOLS[trimmed];
  if (/^\d{6}$/.test(trimmed)) return `${trimmed}.KS`;
  if (/^\d{6}\.(KS|KQ)$/i.test(trimmed)) return trimmed.toUpperCase();

  if (/^[A-Za-z]{1,5}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^[A-Z]{1,6}(\.[A-Z]{1,3})?$/.test(trimmed)) return trimmed;

  return trimmed;
}

export function isTickerLike(input) {
  const trimmed = input.trim();
  if (SYMBOLS[trimmed]) return true;
  if (/^\d{6}(\.(KS|KQ))?$/i.test(trimmed)) return true;
  if (/^[A-Za-z]{1,5}$/.test(trimmed)) return true;
  if (/^[A-Z]{1,6}(\.[A-Z]{1,3})?$/.test(trimmed)) return true;
  return false;
}
