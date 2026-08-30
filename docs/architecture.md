# Equity Lens 아키텍처

## 목표와 경계

Equity Lens는 단일 사용자가 미국 상장·SEC 제출 기업의 시장, 공시, 기사, 거시경제 정보를
한 화면에서 비교하는 Next.js 애플리케이션이다. 검색·현재가·재무·기사·거시 데이터는
Equity Lens의 내부 API를 사용한다. 주가 시각화만 브라우저가 TradingView 공식 외부 위젯을
직접 로드한다.

아키텍처의 핵심 경계는 다음과 같다.

- API 키가 필요한 외부 요청은 서버에만 둔다.
- 서버 공급자 원본 응답을 내부 도메인 타입으로 정규화한 뒤 UI에 전달한다.
- TradingView 위젯은 고정된 공식 HTTPS 스크립트와 검증된 심볼만 사용하며 별도 키가 없다.
- 시장, 재무, 기사, 거시경제 요청과 외부 위젯을 분리해 한 공급자 장애가 전체 화면을 막지 않게 한다.
- 결측값을 임의의 0으로 바꾸지 않고 값, 원천 기간, 결측 사유를 함께 보존한다.
- 점수 규칙은 UI에서 분리한 결정론적 함수와 데이터형 임계값으로 관리한다.

## 런타임 구성

```text
┌────────────────────────────────────────────────────────────────────┐
│ Browser                                                            │
│ EquityDashboard · SWR · TradingView widget · localStorage          │
└──────────┬───────────────────────────────────────┬─────────────────┘
           │ 같은 origin의 /api/* 요청              │ 공식 외부 스크립트
┌──────────▼───────────────────────────────────┐   │
│ Next.js App Router                           │   └──> TradingView
│ Route Handlers ─ validation ─ common errors  │        chart data/UI
└──────┬──────────────┬──────────────┬─────────┘
       │              │              │
  Finnhub        SEC EDGAR       FRED · Federal Reserve RSS
  market/news    XBRL facts      macro/policy news
```

`app/page.tsx`는 URL `symbol`을 먼저 검증하고, 유효하지 않으면 공개 기본 심볼과 AAPL
fallback을 적용한다. 결정된 심볼과 공개 폴링 간격을 클라이언트 대시보드에 전달하고 실제
데이터는 `EquityDashboard`가 섹션별 SWR 요청으로 가져온다. 재무 API는 Finnhub와 독립적으로
동작하도록 가격을 포함하지 않으며, 브라우저가 최신 현재가와 SEC 계산 입력을 결합해 가격
의존 지표와 점수를 다시 계산한다. TradingView 위젯은 이 계산 경로와 분리되어 서버 키나
프로필 요청이 실패해도 검증된 ticker만으로 생성된다.

## 모듈 책임

| 경로 | 책임 |
| --- | --- |
| `app/api/**/route.ts` | 입력 검증, 공급자 호출, HTTP cache 헤더, 공통 오류 응답 |
| `components/dashboard/equity-dashboard.tsx` | 독립 SWR 요청, 종목 상태, 최신성 판정, 지표·점수 조합 |
| `components/chart/tradingview-chart.tsx` | 공식 위젯 스크립트 lifecycle, 설정, attribution, 오류 fallback |
| `components/financials/financial-statements.tsx` | 연간/분기 및 재무제표 탭, 원본 값 설명 |
| `components/news/company-news.tsx` | 정제·정렬된 기업 기사 |
| `components/macro/macro-section.tsx` | 빈도가 다른 거시 관측값과 Fed RSS 부분 상태 |
| `lib/env.ts` | API가 실제 호출될 때 필요한 환경변수 검증 |
| `lib/http.ts` | timeout, 공급자 HTTP 오류, JSON 검증, 안전한 URL, 오류 직렬화 |
| `lib/tradingview.ts` | client-safe ticker 검증, 거래소 prefix 및 고정 심볼 URL 매핑 |
| `lib/providers/*.ts` | 고정 base URL 호출과 공급자별 응답 정규화 |
| `lib/finance/xbrl-normalizer.ts` | XBRL tag fallback, 공시 중복 제거, 독립 분기와 TTM 구성 |
| `lib/finance/calculations.ts` | SEC 입력과 현재가를 핵심 비율로 변환 |
| `lib/finance/scoring*.ts` | 점수 임계값, 결측 coverage, 요인과 신뢰도 산출 |
| `lib/types.ts` | UI와 서버가 공유하는 내부 도메인 타입 |

## 내부 API 경계

모든 종목 path parameter는 대문자로 정규화한 뒤 `^[A-Z0-9.-]{1,10}$`로 검증한다.

| Route | 공급자·역할 | 캐시와 실패 동작 |
| --- | --- | --- |
| `GET /api/search?q=` | Finnhub 미국 종목 목록의 서버 검색 | `/stock/symbol?exchange=US`를 24시간 cache하고 심볼·회사명을 서버에서 필터; 잘못된 검색어는 400 |
| `GET /api/stocks/:symbol/overview` | Finnhub 프로필·현재가·시장 상태 | 프로필 24시간, 현재가·시장 `no-store`; 세 요청을 `allSettled`로 격리하고 성공한 필드를 반환하며 모두 실패할 때만 route 오류 |
| `GET /api/stocks/:symbol/quote` | Finnhub 현재가·시장 상태 | `no-store`; 현재가는 필수, 시장 상태 실패는 `null`로 격리 |
| `GET /api/stocks/:symbol/financials` | SEC ticker/CIK·Company Facts | 응답 6시간, stale 24시간; SEC 미지원 심볼은 404 |
| `GET /api/stocks/:symbol/news` | Finnhub 기업 기사 | 응답 5분, stale 1분 |
| `GET /api/macro` | FRED 7개 시계열 | 1시간; 일부 시리즈 실패는 해당 지표 결측, 전부 실패하면 오류 |
| `GET /api/macro/news` | Federal Reserve 공식 RSS | 15분; 거시지표 API와 독립적으로 실패 |

성공 응답은 route별 도메인 형태를 사용한다. 오류는 아래 공통 구조로 직렬화하며 stack,
환경 전체, 외부 원문 응답을 노출하지 않는다.

```ts
type ApiError = {
  code: string;
  message: string;
  source?: string;
  retryable: boolean;
};
```

필수 환경변수가 없으면 해당 route 호출 시 `503 CONFIGURATION_REQUIRED`를 반환한다. 환경변수
검증이 모듈 import 시점에 실행되지 않으므로 키가 없는 환경에서도 테스트와 빌드가 가능하다.

## 공급자 정규화

### Finnhub

- base URL은 `https://finnhub.io/api/v1/`로 고정한다.
- `/stock/symbol?exchange=US`의 미국 종목 목록을 24시간 cache한 뒤 입력 문자열을 심볼·회사명과
  비교한다. common stock/ordinary share 유형과 유효한 심볼만 최대 12개로 제한한다.
- quote의 UNIX timestamp를 ISO 문자열로 바꿔 조회시각과 분리한다.
- 기업 기사는 게시시각 내림차순으로 다시 정렬하고 HTML을 제거한 summary를 240자 안팎으로
  제한한다. summary가 없으면 제목 기반 안내문을 사용하며 원문 본문은 수집하지 않는다.
- 외부 기사·이미지·기업 URL은 `http:` 또는 `https:`만 허용한다.

### TradingView

- 브라우저는 `https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js`만
  동적으로 추가하며 서버 proxy를 거치지 않는다.
- 위젯 설정 객체 전체를 `JSON.stringify`로 직렬화한다. 종목 변경은 허용하지 않고 내장 기간·
  봉 간격 도구, 캔들 스타일, 거래소 시간대, 한국어 locale을 사용한다.
- Finnhub 프로필의 거래소 문자열은 NASDAQ, NYSE, AMEX, CBOE, OTC prefix로 제한해 매핑한다.
  매핑할 수 없으면 검증된 ticker만 전달한다.
- 심볼 링크의 scheme과 host는 `https://www.tradingview.com`으로 고정한다. ticker는 동일한
  `^[A-Z0-9.-]{1,10}$` 규칙을 통과해야 한다.
- Equity Lens는 차트 원시 OHLCV를 받거나 정규화·캐시·저장·재배포하지 않는다. attribution을
  유지하고 외부 스크립트 실패 시 같은 종목의 직접 링크를 표시한다.
- 실시간·지연 여부와 종목 가용성은 거래소 및 TradingView 정책을 따른다. 현재가 카드와
  점수 계산 경로는 별도 공급자를 사용하므로 가격과 시각이 다를 수 있다.

구성 옵션과 데이터 정책은 TradingView의
[Advanced Chart 위젯 문서](https://www.tradingview.com/widget-docs/widgets/charts/advanced-chart)와
[위젯 데이터 FAQ](https://www.tradingview.com/widget-docs/faq/data/)를 기준으로 한다.

### SEC EDGAR

- `company_tickers.json`으로 심볼을 10자리 padding CIK에 연결한다.
- 모든 요청에 `SEC_USER_AGENT`를 넣고 프로세스 안에서 요청 시작을 200ms 이상 간격으로
  직렬화한다.
- Company Facts의 `filed`, `form`, `start`, `end`, `fy`, `fp`, `frame`, accession을 함께
  검토한다.
- 10-K/20-F/40-F와 10-Q 수정 공시를 인식한다. 같은 기간의 후보는 최신 제출일·수정 여부를
  먼저 적용하고, 같은 공시 안에서는 concept fallback 우선순위와 accession 순으로 고른다.
- 기간 길이와 frame을 이용해 연간, 독립 분기, 누적 YTD를 구분한다. 가능한 경우 YTD 차이와
  연간에서 이전 YTD를 뺀 값으로 독립 분기를 유도한다.
- 최근 4개 연속 독립 분기가 모두 있을 때만 TTM을 만든다. 불연속이거나 한 항목이라도 없으면
  해당 TTM은 결측이며 연간값을 TTM으로 바꾸지 않는다. 성장률만 현재·이전 TTM 쌍이 없을 때
  현재·이전 연간 쌍으로 일관되게 fallback한다.
- 대차대조표 항목은 자산·자본·부채 중 사용 가능한 anchor의 공통 최신 분기말과 전년 비교
  시점값을 사용해 서로 다른 날짜의 값을 한 비율에 섞지 않는다.
- reporting currency 하나로 monetary/per-share fact를 제한한다. Finnhub 가격 통화와 SEC 공시
  통화가 다르거나 가격 통화를 확인할 수 없으면 PER·PBR의 가격 입력을 제외한다.
- 누적 YTD flow는 연속 누적값 차이로 독립 분기를 만들 수 있지만, 가중평균주식수 변화로
  단순 가산할 수 없는 EPS는 YTD 차감으로 만들지 않는다.
- 각 `FinancialValue`는 값, 단위, 원천 기간, 공시일, form, 결측 사유를 함께 가진다.

### FRED와 Federal Reserve RSS

- FRED는 DFEDTARL, DFEDTARU, DFF, CPIAUCSL, UNRATE, A191RL1Q225SBEA, DGS10만 고정 endpoint에서
  요청한다.
- FRED의 `.` 및 비유한 값은 건너뛰며 CPI는 최신 관측월과 정확히 12개월 전 관측월을 비교해
  전년동월비를 계산한다.
- 관측일과 Equity Lens 조회시각을 별도 필드로 보존한다. observations의 `realtime_start`는
  실제 시계열 갱신일이 아니므로 갱신일로 표시하지 않는다.
- RSS는 공식 `press_monetary.xml`만 파싱한다. 잘못된 날짜와 안전하지 않은 URL을 제외하고
  HTML·script·style을 제거한 뒤 게시시각 내림차순으로 정렬한다.

## 재무 계산과 점수

`xbrl-normalizer`가 만든 `FinancialMetricInputs`와 Finnhub 현재가를
`calculateInvestmentMetrics`에 전달한다. 분모가 없거나 0 이하라 계산 의미가 없으면 `null`을
반환한다. 예를 들어 EPS 또는 BPS가 0 이하인 경우 PER 또는 PBR을 생성하지 않는다.

계산된 지표는 `calculateInvestmentScore`에 전달된다. 점수 함수는 각 지표를
`available`, `missing`, `not-meaningful`로 분류하고 평가 가능한 가중치만 정규화한다.
coverage가 50% 미만이면 점수는 `null`이다. UI는 산정 기준일, coverage, 신뢰도, 최대 3개의
긍정·부정 요인과 결측 지표를 함께 표시한다. 임계값 전체는
[점수 모델](scoring-model.md)에 기록되어 있다.

## 클라이언트 상태와 최신성

- 초기 심볼 우선순위는 URL `symbol` → `NEXT_PUBLIC_DEFAULT_SYMBOL` → AAPL이다.
- 최근 선택 심볼 최대 5개만 `localStorage`에 저장해 버튼으로 표시한다. 최근 목록은 자동으로
  초기 심볼을 바꾸지 않으며 API 응답과 기사 본문도 저장하지 않는다.
- 검색 결과는 combobox/listbox 역할과 화살표·Escape·Enter 키 조작을 지원한다.
- 현재가 SWR은 시장 개장 중 설정된 간격으로 갱신하고 숨겨진 탭 또는 시장 마감 시 멈춘다.
  시장 상태가 `null`이면 60초 간격으로 현재가와 시장 상태를 다시 요청한다.
- quote 공급자 시각이 90초 이내일 때만 개장 중 상태를 실시간 갱신으로 표시한다.
- 각 서버 데이터 섹션은 별도 SWR 상태를 가지며, TradingView 스크립트가 실패해도 현재가·재무·
  기사·거시 카드에는 영향을 주지 않는다.

## 보안과 운영 특성

- Finnhub·FRED 키에는 `NEXT_PUBLIC_` 접두사를 사용하지 않는다.
- 서버 공급자 base URL과 TradingView의 script·support host·심볼 링크 origin은 코드에 고정되어
  있고 사용자 입력 URL을 proxy하지 않는다.
- 공통 HTTP 함수는 `AbortSignal.timeout`을 사용하며 기본 timeout은 8초다.
- 외부 JSON은 Zod schema를 통과해야 하고 RSS는 제한된 구조만 읽는다.
- 키, 사용자 입력, 응답 전문을 애플리케이션 로그로 출력하는 코드가 없다.
- 응답 보안 헤더는 CSP의 frame/base/form/object 제한, referrer policy, permissions policy,
  MIME sniffing 방지, same-origin frame 정책을 포함한다.
- TradingView 위젯은 브라우저가 제3자 호스트에 직접 연결하므로 네트워크 정책이나 콘텐츠
  차단 확장 프로그램에 의해 실패할 수 있다. 실패 상태는 위젯 영역에만 격리한다.
- SEC 속도 제한과 메모리 cache는 프로세스 단위다. 서버리스 scale-out에서는 인스턴스 사이의
  전역 조정 수단이 아니므로 배포 트래픽과 SEC fair-access 정책을 함께 관리해야 한다.

## 검증 구조

Vitest는 실제 공급자 네트워크 대신 fixture와 mocked fetch를 사용한다.

- `tests/scoring.test.ts`: 모든 임계값, 결측 정규화, coverage, 대표 기업 fixture
- `tests/xbrl-normalizer.test.ts`: 공시 중복·수정·YTD·fallback·TTM·시점값·결측
- `tests/provider-normalization.test.ts`: Finnhub quote·기사 정렬·URL 정제
- `tests/provider-macro-normalization.test.ts`: FRED 결측·CPI와 RSS 파싱·정렬·고정 URL·캐시
- `tests/tradingview.test.tsx`: 거래소·심볼·URL 매핑, 고정 설정, script 교체·cleanup·fallback
- `tests/dashboard-components.test.tsx`: 점수 카드와 재무제표 표의 fixture 렌더링
- `tests/dashboard-keyless.test.tsx`: 키 없는 화면의 위젯 독립성, 종목 URL·최근 선택 상호작용
- `tests/env.test.ts`: SEC User-Agent의 실제 연락처 형식과 placeholder 거부

공유 전에는 lint, TypeScript, 전체 테스트, 프로덕션 build, `git diff --check`를 모두 실행한다.
