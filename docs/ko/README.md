# Equity Lens 한국어 안내

이 문서는 빠른 시작을 위한 요약입니다. 데이터 방법론과 전체 제한 사항은
[원본 README](../../README.md)를 확인하세요.

## 목적

Equity Lens는 SEC 공시 대상 미국 상장 보통주의 시장 상태, 재무제표, 정량 투자지표,
기업 기사와 미국 거시경제를 한 화면에 모으는 한국어 리서치 보조 대시보드입니다. 공개된
규칙으로 0~100점을 계산하며, 평가 coverage가 부족하면 숫자 대신 데이터 부족 상태를 표시합니다.
주문이나 거래를 실행하지 않으며 투자 권유 도구가 아닙니다.

## 빠른 시작

Node.js 20.9 이상이 필요합니다.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

브라우저에서 <http://localhost:3000>을 열거나 `/?symbol=AAPL`로 초기 종목을 지정합니다.
실제 공급자 데이터를 보려면 Finnhub·FRED 키와 유효한 SEC 요청 식별자를 설정해야 합니다.

## 주요 기능

- symbol·회사명 검색, 최근 종목과 공유 가능한 URL
- Finnhub 회사 profile·시세·시장 상태·기업 기사
- SEC Company Facts 기반 연간·독립 분기 재무제표와 투자지표
- coverage와 신뢰도를 포함한 결정론적 점수 및 주요 긍정·부정 요인
- FRED/Federal Reserve 기반 미국 거시 지표와 통화정책 소식
- 브라우저에서 직접 로드하는 TradingView 외부 chart widget

## 설정·운영·안전

`FINNHUB_API_KEY`, `FRED_API_KEY`, `SEC_USER_AGENT`는 서버 전용입니다.
`NEXT_PUBLIC_DEFAULT_SYMBOL`, `NEXT_PUBLIC_QUOTE_POLL_INTERVAL_MS`만 공개 UI 설정으로
사용합니다. 비밀 키에 `NEXT_PUBLIC_` 접두사를 붙이거나 저장소에 커밋하지 마세요.

공급자마다 기준 시각, 지연과 호출 한도가 다르며 TradingView chart는 별도 외부 서비스입니다.
점수와 요약은 미래 성과를 보장하지 않으므로 원문 공시와 데이터 시각을 함께 확인하세요.

## 검증

검증은 실제 공급자 네트워크 대신 fixture와 mocked fetch를 사용합니다.

```bash
npm run lint
npm run typecheck
npm test
npm run build
git diff --check
```
