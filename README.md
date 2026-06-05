# 주식 예측 프로그램

Yahoo Finance 데이터를 활용한 주식 가격 예측 및 기술적 분석 도구입니다.

## 기능

- **실시간 주가 조회** - Yahoo Finance API 연동
- **기술적 지표** - SMA, EMA, RSI, MACD, 볼린저 밴드
- **가격 예측** - 선형 회귀 기반 N일 후 가격 예측
- **종합 분석** - 여러 지표를 종합한 매매 추천

## 설치

```bash
cd stock-predictor
npm install
```

## 사용법

```bash
# Apple 주식 5일 예측
npm start AAPL

# 삼성전자 10일 예측
npm start 005930.KS 10

# 한글 이름으로 검색
npm start 삼성전자
```

## 종목 코드

| 한글 | 코드 |
|------|------|
| 삼성전자 | 005930.KS |
| SK하이닉스 | 000660.KS |
| NAVER | 035420.KS |
| Apple | AAPL |
| Tesla | TSLA |
| NVIDIA | NVDA |

한국 주식: `종목코드.KS` (코스피), `종목코드.KQ` (코스닥)

## 주의사항

이 프로그램의 예측과 분석은 **교육 및 참고 목적**입니다.
실제 투자 결정에 사용하지 마세요. 주식 투자에는 원금 손실 위험이 있습니다.
