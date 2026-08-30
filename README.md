# Equity Lens

Equity Lens는 미국 증시에 상장되고 SEC 공시를 제출하는 보통주의 시장 상태, 재무제표,
핵심 투자지표, 기업 기사, 미국 거시경제를 한 화면에서 확인하는 한국어 리서치 보조
대시보드입니다. 공개된 정량 규칙으로 기업 데이터를 0~100점으로 평가하며, 결측치 비중이
높을 때는 숫자 대신 평가 데이터 부족 상태를 표시합니다.

이 프로젝트는 주문이나 거래를 실행하지 않습니다. 모든 점수와 해석은 투자 권유가 아닌
정보 제공용이며, 투자 판단의 유일한 근거로 사용할 수 없습니다.

## 지원 범위와 한계

MVP의 기본 대상은 다음 조건을 모두 만족하는 종목입니다.

- 미국 증시에 상장된 보통주 또는 보통주에 준하는 ordinary share
- SEC EDGAR에서 ticker와 CIK를 연결할 수 있는 제출 기업
- SEC Company Facts의 US-GAAP XBRL 태그로 필요한 재무 항목을 구성할 수 있는 기업

현재 구현의 확인된 한계는 다음과 같습니다.

- SEC 원천 태그와 제출 주기는 기업마다 다릅니다. 태그 fallback으로 차이를 흡수하지만 일부
  지표나 기간은 결측일 수 있습니다.
- 연간 공시는 10-K, 20-F, 40-F를 인식하지만 독립 분기는 10-Q를 중심으로 구성하므로 해외
  발행사 일부는 분기 비교가 제한될 수 있습니다. 현재 재무 concept mapping은 `us-gaap`
  namespace를 대상으로 하므로 IFRS 전용 20-F/40-F 제출자는 재무 데이터가 부족할 수 있습니다.
- TradingView 차트의 실시간·지연 여부와 종목 가용성은 거래소 및 TradingView 정책을 따릅니다.
  현재가 카드(Finnhub)와 재무 기반 투자지표(SEC)는 공급자와 기준시각이 달라 값이 일치하지
  않을 수 있습니다.
- 차트는 브라우저에서 TradingView의 외부 스크립트를 직접 로드하므로 네트워크 정책이나
  콘텐츠 차단 확장 프로그램의 영향을 받을 수 있습니다. 이때는 직접 열기 링크를 제공합니다.
- FRED 시계열의 빈도와 관측일은 서로 다릅니다. 거시경제 카드는 각 지표의 실제 관측일을
  별도로 표시합니다.
- 범용 점수 모델은 업종별 적정 밸류에이션 차이, 정성적 경쟁력, 경영진, 이벤트 위험을
  완전히 반영하지 않습니다.

## 주요 기능

- 심볼 또는 회사명 검색, 최근 선택 종목, 공유 가능한 `?symbol=AAPL` URL
- 회사 프로필, 현재가, 전일 대비, 장중 OHLC, 시장 개장 상태와 데이터 시각
- TradingView Advanced Real-Time Chart의 캔들 표시와 내장 기간·봉 간격 도구
- 최근 5개 연간 기간과 최근 4개 독립 분기의 손익·재무상태·현금흐름 표
- PER, EPS, PBR, BPS, ROE, ROA, 성장률, FCF 마진, 안전성 지표
- 0~100 정량 점수, 평가 커버리지, 신뢰도, 주요 긍정·부정 요인과 결측 지표
- 최신순 기업 기사와 정제된 짧은 요약
- 미국 정책금리 범위, 유효금리, CPI 전년동월비, 실업률, GDP 성장률, 10년물 금리
- Federal Reserve 공식 통화정책 RSS 소식
- 섹션별 스켈레톤, 빈 상태, 설정 오류, 공급자 부분 오류 표시

## 기술 스택

| 영역 | 구현 |
| --- | --- |
| 웹 | Next.js 16 App Router, React 19, TypeScript |
| 스타일 | 템플릿 기반 전역 CSS, 반응형 12열/2열/1열 레이아웃 |
| 클라이언트 데이터 | SWR |
| 차트 | TradingView Advanced Real-Time Chart 외부 위젯 |
| 외부 응답 검증 | Zod |
| RSS 파싱 | fast-xml-parser |
| 테스트 | Vitest, Testing Library, jsdom |
| 기반 템플릿 | `internal-tool-base` v2.0.0 |

Tailwind와 별도 UI 프레임워크는 추가하지 않았습니다.

## 데이터 흐름

```text
브라우저의 EquityDashboard
  ├─ 독립 SWR 요청 ──> Next.js Route Handlers
  │                     ├─ Finnhub ──> 검색·프로필·시세·기사
  │                     ├─ SEC EDGAR -> ticker/CIK·Company Facts
  │                     ├─ FRED ─────> 7개 미국 거시 시계열
  │                     └─ Fed RSS ──> 통화정책 보도자료
  ├─ 현재가 + 정규화된 SEC 입력
  │     └─ 핵심 지표 계산 ──> 결정론적 점수·커버리지
  └─ 공식 외부 위젯 스크립트 ──> TradingView 차트 직접 로드
```

API 키가 필요한 외부 호출은 서버 전용 모듈 및 Route Handler 안에만 있습니다. 해당 공급자
응답은 Zod 또는 명시적 정규화 함수를 통과해 내부 도메인 타입으로 변환됩니다. TradingView
위젯만 예외적으로 브라우저에서 공식 스크립트를 직접 로드하며 별도 키를 사용하지 않습니다.
자세한 내용은 [아키텍처](docs/architecture.md)와 [데이터 출처 매핑](docs/data-sources.md)을
참고하세요.

## 설치와 실행

### 요구사항

- Node.js 20.9 이상
- npm 10 계열 권장
- 실제 공급자 데이터를 확인하려면 Finnhub와 FRED API 키
- SEC 요청에 사용할 애플리케이션 식별자와 유효한 연락처
- 차트 외부 위젯을 허용하는 브라우저 네트워크 환경(별도 TradingView 키는 필요 없음)

### 로컬 실행

```bash
git clone https://github.com/k4nul/equity-lens.git
cd equity-lens
npm ci
cp .env.example .env.local
npm run dev
```

lockfile을 사용할 수 없는 환경에서만 `npm install`을 대신 사용합니다. 브라우저에서
`http://localhost:3000`을 열거나 `http://localhost:3000/?symbol=AAPL`처럼 초기 심볼을
지정할 수 있습니다.

초기 심볼은 유효한 URL `symbol` → `NEXT_PUBLIC_DEFAULT_SYMBOL` → AAPL 순으로 정합니다.
최근 선택 심볼은 최대 5개를 `localStorage`에 저장해 재선택 버튼으로 표시하지만 시작 종목으로
자동 선택하지 않습니다.

실제 키가 없어도 import, 테스트, 타입 검사, 프로덕션 빌드는 성공하도록 구성되어 있습니다.
키가 필요한 API를 호출하면 `503 CONFIGURATION_REQUIRED`가 반환되고 화면에는 필요한 변수명이
표시됩니다. fixture 데이터는 테스트에서만 사용하며 실제 화면의 대체 데이터로 사용하지
않습니다. 서버 API 키가 없어도 TradingView 위젯 컨테이너와 설정은 독립적으로 생성됩니다.

## 환경변수

`.env.example`을 `.env.local` 또는 `.env`로 복사한 뒤 값을 채웁니다. 두 파일 모두 Git에서
무시되며 커밋하면 안 됩니다.

```dotenv
# Server-only secrets
FINNHUB_API_KEY=
FRED_API_KEY=

# SEC requests must identify the application and a valid contact address.
SEC_USER_AGENT=EquityLens/1.0 your-email@example.com

# Public, non-secret UI configuration
NEXT_PUBLIC_DEFAULT_SYMBOL=AAPL
NEXT_PUBLIC_QUOTE_POLL_INTERVAL_MS=15000
```

| 변수 | 공개 여부 | 용도 |
| --- | --- | --- |
| `FINNHUB_API_KEY` | 서버 전용 | 검색, 프로필, 현재가, 시장 상태, 기업 기사 |
| `FRED_API_KEY` | 서버 전용 | 미국 거시경제 7개 시계열 |
| `SEC_USER_AGENT` | 서버 전용 식별자 | 모든 SEC 요청의 `User-Agent` 헤더 |
| `NEXT_PUBLIC_DEFAULT_SYMBOL` | 공개 설정 | 유효한 URL 심볼이 없을 때 초기 종목, 미설정 시 AAPL |
| `NEXT_PUBLIC_QUOTE_POLL_INTERVAL_MS` | 공개 설정 | 개장 중 현재가 갱신 간격, 기본 15초·최소 5초 |

`FINNHUB_API_KEY`와 `FRED_API_KEY`에 `NEXT_PUBLIC_` 접두사를 붙이지 마세요. 클라이언트 번들에
노출될 수 있습니다. TradingView에는 추가 API 키나 환경변수를 설정하지 않습니다.

### SEC User-Agent가 필요한 이유

SEC EDGAR는 자동화 요청의 주체와 연락 가능한 주소를 식별할 수 있는 `User-Agent`를
요구합니다. 예시의 이메일을 실제로 연락 가능한 주소로 교체하세요. 구현은 프로세스당 요청
시작 간격을 200ms 이상으로 두어 초당 최대 5회로 제한하고, ticker 목록과 Company Facts를
캐시해 반복 호출을 줄입니다. SEC에는 별도 API 키가 없습니다.

## 점수 모델 개요

점수 규칙과 임계값은 `lib/finance/scoring-rules.ts`에 데이터로 분리되어 있으며 계산 함수는
동일 입력에 항상 동일 결과를 반환합니다.

| 범주 | 최대 가중치 |
| --- | ---: |
| 수익성 | 30 |
| 밸류에이션 | 25 |
| 재무안전성 | 20 |
| 성장성과 현금창출 | 20 |
| 주주가치와 데이터 신뢰도 | 5 |

결측 지표는 0점으로 간주하지 않고 평가 가능한 가중치에서 제외합니다.

```text
normalizedScore = round(earnedWeight / availableWeight * 100)
coverage = availableWeight / 100
```

- coverage 80% 이상: 신뢰도 높음
- coverage 60% 이상 80% 미만: 신뢰도 보통
- coverage 50% 이상 60% 미만: 잠정 점수, 신뢰도 낮음
- coverage 50% 미만: 숫자 점수 대신 평가 데이터 부족

음수 또는 0 이하 EPS의 PER, 음수 또는 0 이하 BPS의 PBR처럼 계산 의미가 없는 값도 점수
커버리지에서 제외합니다. 전체 임계값, 라벨, 결측 처리와 모델 한계는
[점수 모델 문서](docs/scoring-model.md)에 공개되어 있습니다.

## 실시간·지연 상태 기준

현재가 카드의 갱신 상태는 Finnhub 공급자 타임스탬프와 미국 시장 상태를 함께 사용합니다.

| 조건 | 화면 상태 |
| --- | --- |
| 시장 개장, 공급자 시각이 현재 기준 90초 이내 | 실시간 갱신 중 |
| 시장 개장, 공급자 시각이 90초 초과 | 지연 가능 |
| 시장 상태 응답을 받지 못함 | 시장 상태 확인 불가 · 마지막 거래 데이터 |
| 시장이 열려 있지 않음 | 시장 마감 · 마지막 거래 데이터 |
| 현재가 재요청 실패, 마지막 성공 값 존재 | 현재가 갱신 실패 · 마지막 성공 데이터 |

미국 시장 개장 중에는 기본 15초마다 현재가를 요청합니다. 브라우저 탭이 숨겨지거나 시장이
닫히면 폴링을 중지합니다. 시장 상태를 확인하지 못한 경우에는 현재가와 시장 상태를 60초
간격으로 다시 요청합니다. 자동 갱신 자체만으로 실시간이라고 표시하지 않으며 기사, 공시,
거시경제는 각각의 게시·공시·관측 시각을 따로 표시합니다.

TradingView 차트는 위 표의 현재가 판정과 별도입니다. 표시 데이터의 실시간·지연 여부는
TradingView와 거래소 정책을 따르며, Equity Lens는 차트의 원시 OHLCV나 공급자 시각을 받지
않습니다. 따라서 현재가 카드 및 투자지표와 가격·시각이 다를 수 있습니다.

## 캐시와 API 사용량

| 데이터 | 구현 캐시 정책 |
| --- | --- |
| Finnhub 현재가·시장 상태 | `no-store` |
| Finnhub 미국 종목 목록·검색 | 24시간 |
| Finnhub 프로필 | 24시간 |
| Finnhub 기업 기사 | 5분 |
| SEC ticker→CIK | 24시간 |
| SEC Company Facts | 12시간, 재무 API 응답은 6시간 캐시·24시간 stale 허용 |
| FRED 거시경제 | 1시간 |
| Federal Reserve RSS | 15분 |

TradingView 위젯은 브라우저가 직접 로드합니다. Equity Lens 서버는 원시 OHLCV를 요청하거나
캐시·저장·재배포하지 않으며, 기간과 봉 간격은 위젯의 내장 도구가 관리합니다.

외부 요청의 공통 기본 timeout은 8초이며 SEC 목록과 Company Facts는 각각 10초, 12초입니다.
초기 화면은 여러 독립 섹션을 동시에 조회하므로 Finnhub·FRED 계정의 호출 한도와 Vercel
인스턴스 수를 함께 고려하세요. SEC의 메모리 캐시와 속도 제한은 프로세스 단위이므로 여러
서버리스 인스턴스 사이에서 전역 한도를 조정하지는 않습니다.

## 테스트와 빌드

실제 공급자 네트워크를 호출하지 않는 fixture 및 mocked fetch 테스트를 사용합니다.

```bash
npm run lint
npm run typecheck
npm test
npm run build
git diff --check
```

테스트 범위에는 점수 임계값과 coverage, SEC 중복·수정 공시·YTD/독립 분기·TTM 정규화,
Finnhub/FRED/RSS 정규화, 잘못된 URL 제거, SEC User-Agent 검증, 점수·재무 fixture 렌더링,
TradingView 거래소·심볼·고정 URL 매핑과 스크립트 lifecycle·오류 fallback, 키가 없는 화면의
변수 안내와 종목 URL 탐색이 포함됩니다. 외부 위젯 자체의 원격 렌더링은 테스트에서 모킹하지
않습니다.

## Vercel 배포

1. Vercel에서 New Project를 선택하고 private GitHub 저장소 `k4nul/equity-lens`를 import합니다.
2. Framework Preset은 자동 감지된 Next.js를 사용하고 Root Directory는 저장소 루트로 둡니다.
3. Project Settings → Environment Variables에서 위 5개 변수를 Production에 설정합니다.
   Preview·Development에서도 실제 데이터를 확인하려면 해당 환경에도 별도로 추가합니다.
4. `SEC_USER_AGENT`의 예시 이메일을 유효한 연락처로 교체하고 배포합니다.
5. 배포 후 `/`, `/?symbol=AAPL`, `/api/stocks/AAPL/quote`, `/api/macro`의 상태를 확인합니다.
6. 환경변수를 바꾼 경우 기존 배포에는 소급 적용되지 않으므로 새로 배포합니다.

Vercel의 최신 화면과 권한 요건은 [Git 저장소 배포 문서](https://vercel.com/docs/git)와
[환경변수 문서](https://vercel.com/docs/environment-variables)를 참고하세요.

## 데이터 및 면책

Equity Lens는 Finnhub, SEC EDGAR, FRED, Federal Reserve 원천을 정규화해 표시하고,
TradingView의 공식 외부 위젯으로 주가 시각화를 제공합니다. 공급자 오류, 지연, 공시 정정,
태그 차이로 값이 변경되거나 누락될 수 있으므로 원문과 기준시각을 함께 확인해야 합니다.
차트는 브라우저에서 제3자 서비스에 직접 연결되며, 기사 요약은 공급자가 제공한
제목·summary만 정제하고 기사 본문은 별도로 수집하지 않습니다.

모든 점수, 지표, 기사 요약과 해석은 교육·정보 제공 목적입니다. 미래 성과를 예측하거나
보장하지 않으며, 최종 판단과 그 결과에 대한 책임은 이용자에게 있습니다.
