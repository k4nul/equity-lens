# 작업 로그

## 템플릿 선택

- 선택: `internal-tool-base` v2.0.0
- 실제 원본: `/home/k4nul/git/web/web-template/templates/internal-tool-base`
- 근거: Equity Lens는 거래나 주문을 수행하지 않고 조회·분석에 집중하는 단일 사용자
  대시보드이므로, 승인된 템플릿 중 앱 셸·KPI·검색·표·반응형 패턴이 가장 가깝다.
- 경로 메모: 요청에 명시된 `/home/k4nul/git/web-template`은 존재하지 않아 동일 Git 저장소의
  실제 체크아웃 경로인 `/home/k4nul/git/web/web-template`을 사용했다.
- 경계: 초기 스캐폴드 복사와 외부 공급자 연동 구현을 별도 커밋 단계로 분리하며, 원본
  저장소는 수정하지 않는다.

## 2026-08-30 차트 공급자 전환

- 기존 서버 캔들 route·provider schema·domain type·cache 흐름과 로컬 차트 렌더링 의존성을
  제거했다.
- TradingView Advanced Real-Time Chart 공식 외부 위젯을 브라우저 직접 로드 방식으로
  연결했다. 별도 키, 서버 proxy, 원시 OHLCV 저장·재배포는 없다.
- 거래소 prefix와 ticker-only fallback, 고정 HTTPS 심볼 링크, `ko` locale, attribution,
  script 오류 직접 링크를 구현했다.
- keyless 대시보드, React Strict Mode 단일 script, 종목 교체·cleanup, URL 안전성까지 fixture와
  jsdom으로 검증했다.
- 기능 커밋: `c932e96 feat(chart): replace Finnhub candles with TradingView widget`
- 검증: lint PASS, typecheck PASS, 8 files / 193 tests PASS, build PASS,
  `git diff --check` PASS.
