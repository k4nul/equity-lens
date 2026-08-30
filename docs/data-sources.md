# 데이터 출처와 화면 필드 매핑

Equity Lens는 다섯 개의 공식·계약형 공급자를 사용한다. Finnhub, SEC EDGAR, FRED,
Federal Reserve 응답은 서버에서 검증·정규화하며 화면은 내부 도메인 타입만 사용한다.
TradingView만 공식 외부 위젯을 브라우저에서 직접 로드한다. 서로 다른 빈도와 기준시각을
하나의 날짜로 합치지 않는다.

## 공급자 개요

| 공급자 | 고정 원천 | 인증·식별 | 담당 영역 |
| --- | --- | --- | --- |
| Finnhub | `https://finnhub.io/api/v1/` | `FINNHUB_API_KEY` | 종목 검색, 기업 프로필, 시세, 미국 시장 상태, 기업 기사 |
| TradingView | `https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js` | 없음 | 브라우저 직접 주가 차트 위젯 |
| SEC EDGAR | `https://www.sec.gov/files/`, `https://data.sec.gov/api/xbrl/` | `SEC_USER_AGENT` | ticker→CIK, Company Facts, 공시 기간과 XBRL 재무값 |
| FRED | `https://api.stlouisfed.org/fred/series/observations` | `FRED_API_KEY` | 정책금리, 물가, 고용, GDP, 국채금리 |
| Federal Reserve | `https://www.federalreserve.gov/feeds/press_monetary.xml` | 없음 | 금리·통화정책 보도자료 RSS |

공급자 문서는 [Finnhub API](https://finnhub.io/docs/api),
[SEC EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces),
[FRED API](https://fred.stlouisfed.org/docs/api/fred/),
[TradingView Advanced Chart](https://www.tradingview.com/widget-docs/widgets/charts/advanced-chart)에서
확인할 수 있다.

## 화면 필드별 원천

| 화면 영역 | 표시 필드 | 원천 | 정규화·파생 규칙 |
| --- | --- | --- | --- |
| 종목 검색 | 심볼, 회사명, 거래소, 유형 | Finnhub `/stock/symbol?exchange=US` | 미국 종목 목록을 24시간 cache하고 심볼·회사명을 서버에서 검색; common stock/ordinary share, 유효 심볼, 최대 12개 |
| 회사 헤더 | 회사명, 심볼, 거래소, 산업, 통화 | Finnhub `/stock/profile2` | 빈 산업은 결측 상태로 표시; overview의 다른 요청이 성공하면 프로필 실패도 부분 응답으로 격리 |
| 현재가 | 현재가, 전일 대비 금액·비율 | Finnhub `/quote` | 공급자 숫자와 UNIX 시각을 내부 `Quote` 및 ISO 시각으로 변환 |
| 장중 범위 | 시가, 고가, 저가, 전일 종가 | Finnhub `/quote` | 공급자 quote 필드 `o`, `h`, `l`, `pc` 매핑 |
| 시장 상태 | 개장·마감·확인 불가 상태 | Finnhub `/stock/market-status` | session·holiday도 내부 타입으로 정규화; overview와 quote route에서 다른 성공 데이터와 독립적으로 격리 |
| 최신성 문구 | 실시간 갱신 중, 지연 가능, 시장 상태 확인 불가, 시장 마감, 갱신 실패 | Finnhub quote timestamp + market status + SWR 상태 | 개장 중 quote 시각 90초 이내인지와 마지막 요청 성공 여부로 판정; 시장 상태가 없으면 60초 간격 재시도 |
| 주가 차트 | 캔들, 거래량, 내장 기간·봉 간격 도구 | TradingView 외부 위젯 | Finnhub 프로필 거래소를 제한된 prefix로 매핑하고 실패 시 ticker만 전달; 원시 OHLCV는 앱이 수신하지 않음 |
| 핵심 재무 | 연간 5개, 독립 분기 4개의 손익·재무상태·현금흐름 | SEC Company Facts | XBRL fallback, 공시 중복 제거, 최신 수정 공시, YTD/독립 분기 구분 |
| 핵심 지표 | EPS, BPS, PER, PBR, ROE, ROA, 성장률, 현금흐름·안전성 비율 | SEC 정규화 입력 + Finnhub 현재가 | `lib/finance/calculations.ts`의 분모 유효성 규칙으로 계산 |
| 정량 점수 | 점수, coverage, 신뢰도, 기준일, 요인, 결측 | 계산된 핵심 지표 + SEC 공시 최신성 | `scoring-rules.ts`의 공개 임계값과 평가 가능한 가중치만 사용 |
| 기업 기사 | 제목, 출처, 게시시각, 원문 링크, 요약 | Finnhub `/company-news` | 최근 45일 요청, 최신순 재정렬, HTML 제거, 최대 20개 정규화·화면 8개 표시 |
| 미국 거시경제 | 7개 지표의 값, 단위, 관측일, 조회시각 | FRED observations | `.` 결측 제외, 날짜별 최신 유효값, CPI만 전년동월비 파생 |
| 통화정책 소식 | 제목, 날짜, 링크, 설명 | Federal Reserve RSS | HTML 제거, 안전한 URL과 유효 날짜만 유지, 최신순·중복 제거, 화면 8개 표시 |

## TradingView 차트 데이터 경계

- 공식 Advanced Real-Time Chart 스크립트를 브라우저가 직접 로드한다. 별도 API 키나 환경변수,
  Equity Lens 서버 proxy가 없다.
- 기간과 봉 간격은 위젯의 내장 도구가 관리한다. 앱은 원시 OHLCV를 다운로드하거나 자체 기간
  버튼을 제공하지 않는다.
- Equity Lens는 위젯 데이터를 캐시·저장·재배포하지 않으며 attribution과 원문 링크를 유지한다.
- 표시 데이터의 실시간·지연 여부와 종목 가용성은 거래소 및 TradingView 정책을 따른다.
- TradingView 차트와 현재가 카드(Finnhub)·투자지표(SEC)는 공급자, 가격 및 시각이 다를 수 있다.
- 외부 스크립트가 네트워크 정책이나 콘텐츠 차단 확장 프로그램에 막히면 직접 열기 링크를
  표시하며, 다른 대시보드 섹션은 계속 동작한다.

## SEC 재무 필드와 XBRL fallback

fallback 태그는 왼쪽부터 우선한다. 다만 같은 기간의 수정·후속 공시가 더 최근이면 최신
유효 공시를 먼저 선택하고, 같은 공시 안의 후보에서 태그 우선순위를 적용한다.

| 내부 필드·화면 행 | US-GAAP concept fallback |
| --- | --- |
| 매출 | `RevenueFromContractWithCustomerExcludingAssessedTax`, `Revenues`, `SalesRevenueNet` |
| 매출총이익 | `GrossProfit` |
| 영업이익 | `OperatingIncomeLoss` |
| 순이익 | `NetIncomeLoss`, `ProfitLoss` |
| 희석 EPS | `EarningsPerShareDiluted` |
| 기본 EPS | `EarningsPerShareBasic` |
| 총자산 | `Assets` |
| 유동자산 | `AssetsCurrent` |
| 총부채 | `Liabilities` |
| 유동부채 | `LiabilitiesCurrent` |
| 자본 | `StockholdersEquity`, `StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest` |
| 현금 | `CashAndCashEquivalentsAtCarryingValue`, `CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents` |
| 발행주식수 | `CommonStockSharesOutstanding` |
| 희석가중평균주식수 | `WeightedAverageNumberOfDilutedSharesOutstanding` |
| 영업현금흐름 | `NetCashProvidedByUsedInOperatingActivities` |
| CAPEX | `PaymentsToAcquirePropertyPlantAndEquipment` |
| 장기부채 | `LongTermDebt`, `LongTermDebtNoncurrent`, `LongTermDebtCurrent` |
| 이자비용 | `InterestExpenseNonOperating`, `InterestAndDebtExpense` |

### 기간 선택

- 연간 기간은 10-K, 20-F, 40-F 및 수정 form을 인식한다.
- 분기 기간은 10-Q 및 수정 form을 인식한다.
- 같은 회계기간의 여러 관측값은 제출일과 수정 form을 먼저 적용한다. 같은 공시 안에서는
  concept fallback 우선순위와 accession 순으로 유효값을 선택한다.
- duration fact는 시작일과 종료일 간격, `fp`, `frame`을 함께 사용해 독립 분기와 누적 YTD를
  구분한다.
- 누적 관측만 있는 flow는 같은 시작일의 앞선 YTD를 빼 독립 분기를 유도할 수 있다. 연간 값과
  이전 YTD가 있으면 4분기 flow를 유도할 수 있다. EPS는 가산 지표가 아니므로 YTD 차감으로
  유도하지 않는다.
- TTM flow는 최근 4개 연속 독립 분기가 모두 있을 때만 합산한다. 분기가 없거나 불연속이면
  TTM은 결측이며 연간값을 TTM으로 표시하지 않는다.
- 자산·부채·자본 같은 instant fact는 공통 최신 대차대조표 anchor 시점과 가능한 전년 비교
  시점을 사용한다. 한 항목의 더 늦은 독립 시점이 전체 기준일을 바꾸지 않는다.
- monetary/per-share fact는 감지한 reporting currency 하나로 제한한다. 시장 가격 통화가
  다르거나 확인되지 않으면 가격 의존 PER·PBR은 결측 처리한다.
- 원천이 없거나 신뢰 가능한 기간을 만들 수 없으면 `null`과 결측 사유를 반환한다.

## 파생 지표

비율은 내부에서 소수가 1인 비율로 저장된다. 예를 들어 20%는 `0.2`다. 분모가 없거나 0
이하라 의미가 없으면 `null`을 반환한다.

| 화면 지표 | 공식 | 원천 |
| --- | --- | --- |
| TTM 매출·영업이익·순이익 | 최근 4개 연속 독립 분기가 모두 있을 때만 합계 | SEC duration facts |
| EPS | `TTM 순이익 / TTM 희석가중평균주식수`; 계산 불가 시 XBRL TTM 희석 EPS | SEC |
| BPS | `최신 자본 / 최신 발행주식수` | SEC instant facts |
| PER | `현재가 / EPS`, EPS가 양수일 때만 | Finnhub + SEC |
| PBR | `현재가 / BPS`, BPS가 양수일 때만 | Finnhub + SEC |
| ROE | `TTM 순이익 / 최근 두 시점 평균 자본` | SEC |
| ROA | `TTM 순이익 / 최근 두 시점 평균 자산` | SEC |
| 부채비율 | `총부채 / 자본` | SEC |
| 유동비율 | `유동자산 / 유동부채` | SEC |
| 이자보상배율 | `TTM 영업이익 / TTM 이자비용` | SEC |
| FCF | `영업현금흐름 - CAPEX` | SEC |
| FCF 마진 | `FCF / TTM 매출` | SEC |
| 매출 성장률 | 현재·이전 TTM 쌍, 없으면 현재·이전 연간 쌍의 동일 기준 비교 | SEC |
| EPS 성장률 | 현재·이전 TTM EPS 쌍, 없으면 현재·이전 연간 EPS 쌍의 동일 기준 비교 | SEC |
| BPS 성장률 | `(최신 BPS - 이전 BPS) / 이전 BPS` | SEC |
| 주식 희석률 | `(최근 희석주식수 - 이전 희석주식수) / 이전 희석주식수` | SEC |
| 공시 최신성 | `조회 기준일 - 최신 재무기간 종료일`의 일수 | SEC period + Equity Lens 시각 |
| 영업이익률 | `영업이익 / 매출` | SEC, 상세 표에서 기간별 계산 |
| 순이익률 | `순이익 / 매출` | SEC, 상세 표에서 기간별 계산 |

성장률의 이전 값은 양수여야 한다. 음수 이전 값에 대한 부호 반전이 경제적 의미를 왜곡할 수
있어 이 경우 결측으로 처리한다. 점수 가중치와 임계값은 [점수 모델](scoring-model.md)을
참고한다.

## FRED 시계열

| series id | 화면 라벨 | 원천 값·파생 | 일반 빈도 |
| --- | --- | --- | --- |
| `DFEDTARL` | 연방기금금리 목표범위 하단 | 최신 유효 관측값 | 일별 |
| `DFEDTARU` | 연방기금금리 목표범위 상단 | 최신 유효 관측값 | 일별 |
| `DFF` | 유효 연방기금금리 | 최신 유효 관측값 | 일별 |
| `CPIAUCSL` | 소비자물가지수 전년동월비 | `(최신 CPI / 정확히 12개월 전 CPI - 1) × 100` | 월별 |
| `UNRATE` | 실업률 | 최신 유효 관측값 | 월별 |
| `A191RL1Q225SBEA` | 실질 GDP 성장률(연율) | 공급자 제공 성장률 | 분기별 |
| `DGS10` | 미국 10년물 국채금리 | 최신 유효 관측값 | 일별 |

FRED 응답의 `.`와 빈 값은 0으로 바꾸지 않는다. CPI의 정확한 전년동월 관측값이 없으면
전년동월비 카드가 결측 사유를 표시한다. 여러 시리즈 중 일부만 실패하면 성공한 카드는
유지된다.

## 기사와 RSS 처리

### 기업 기사

Finnhub에 최근 45일 범위를 요청한다. 공급자 배열 순서를 신뢰하지 않고 `datetime` 기준
내림차순으로 정렬한다. summary가 있으면 HTML과 일부 entity를 제거하고 약 240자로 제한한다.
summary가 없으면 제목으로 짧은 대체 안내를 만들며 외부 기사 본문은 수집하지 않는다.
링크는 `http:` 또는 `https:`만 유지하고 화면에서 새 탭과 `noopener noreferrer`로 연다.

### Federal Reserve 소식

공식 통화정책 RSS만 읽는다. XML entity와 HTML을 일반 텍스트로 바꾸고 script/style 내용을
제거한다. 제목, 안전한 링크, 유효한 게시일이 모두 있는 항목만 유지하며 id 중복 제거 후
최신순으로 정렬한다. RSS가 실패해도 별도 FRED 거시경제 응답은 유지된다.

## 시각 필드의 의미

| 필드 | 의미 |
| --- | --- |
| `providerTimestamp` | Finnhub가 quote 또는 market 상태에 부여한 공급자 시각 |
| `publishedAt` | 기사 또는 RSS 항목의 게시시각 |
| `period.end` / `latestPeriodEnd` | SEC 재무값의 대상 회계기간 종료일 |
| `period.filed` / `latestFiledAt` | SEC 제출일 |
| `observedAt` | FRED 시계열의 실제 관측일 |
| `updatedAt` | 공급자가 실제 갱신일을 제공할 때의 값; 현재 FRED observations에서는 `null` |
| `fetchedAt` | Equity Lens 서버가 해당 정규화 결과를 만든 조회시각 |

화면은 이 필드들을 하나의 공통 기준일로 합치지 않는다. 시장, 공시, 기사, 거시경제의
시각은 각 섹션에서 별도로 해석해야 한다. TradingView 위젯의 표시 시각은 내부
`providerTimestamp`나 `fetchedAt`으로 가져오지 않으며 위젯 안의 거래소 시각을 따른다.
