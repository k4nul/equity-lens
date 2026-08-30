"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { InlineState, dashboardFetcher } from "@/components/dashboard/async-state";
import type { DashboardError } from "@/components/dashboard/async-state";
import { formatCompact, formatDate, formatDecimal, formatPercent, formatPrice } from "@/components/dashboard/format";
import { ScoreCard, type ScoreCardData } from "@/components/dashboard/score-card";
import { StockChart } from "@/components/chart/stock-chart";
import { FinancialStatements } from "@/components/financials/financial-statements";
import { MacroSection } from "@/components/macro/macro-section";
import { CompanyNews } from "@/components/news/company-news";
import type {
  ChartRange,
  ChartSeries,
  CompanyProfile,
  FedNewsItem,
  Financials,
  InvestmentMetrics,
  MacroSnapshot,
  MarketState,
  NewsArticle,
  Quote,
  StockSearchResult,
} from "@/lib/types";
import { CHART_RANGES } from "@/lib/types";
import { calculateInvestmentMetrics } from "@/lib/finance/calculations";
import { calculateInvestmentScore } from "@/lib/finance/scoring";

type OverviewResponse = {
  symbol: string;
  profile: CompanyProfile | null;
  quote: Quote | null;
  market: MarketState | null;
  errors: { profile?: DashboardError; quote?: DashboardError; market?: DashboardError };
  fetchedAt: string;
};

type QuoteResponse = {
  quote: Quote;
  market: MarketState | null;
  marketStatusUnavailable: boolean;
  fetchedAt: string;
};

type SearchResponse = { query: string; results: StockSearchResult[]; fetchedAt: string };
type NewsResponse = { symbol: string; items: NewsArticle[]; fetchedAt: string };
type FedNewsResponse = { items: FedNewsItem[]; fetchedAt: string };

function validSymbol(value: string) {
  const normalized = value.trim().toUpperCase();
  return /^[A-Z0-9.-]{1,10}$/.test(normalized) ? normalized : null;
}

function quoteFreshness(quote: Quote | null, market: MarketState | null, failed: boolean) {
  if (failed && quote) return "현재가 갱신 실패 · 마지막 성공 데이터";
  if (!quote) return "현재가 데이터 대기 중";
  if (!market) return "시장 상태 확인 불가 · 마지막 거래 데이터";
  if (!market.isOpen) return "시장 마감 · 마지막 거래 데이터";
  const ageSeconds = (Date.now() - Date.parse(quote.providerTimestamp)) / 1_000;
  return ageSeconds <= 90 ? "실시간 갱신 중" : "지연 가능";
}

function metricCards(metrics: InvestmentMetrics | null, currency: string) {
  return [
    { label: "PER", value: formatDecimal(metrics?.per, "배"), detail: metrics?.per === null ? "EPS가 0 이하이면 N/M" : "현재가 ÷ TTM EPS" },
    { label: "EPS", value: metrics?.eps === null ? "N/M" : formatPrice(metrics?.eps, currency), detail: "TTM 순이익 ÷ 희석주식수" },
    { label: "PBR", value: formatDecimal(metrics?.pbr, "배"), detail: metrics?.pbr === null ? "BPS가 0 이하이면 N/M" : "현재가 ÷ BPS" },
    { label: "BPS", value: metrics?.bps === null ? "N/M" : formatPrice(metrics?.bps, currency), detail: "보통주 자본 ÷ 발행주식수" },
    { label: "ROE", value: formatPercent(metrics?.roe), detail: "TTM 순이익 ÷ 평균 자본" },
    { label: "ROA", value: formatPercent(metrics?.roa), detail: "TTM 순이익 ÷ 평균 자산" },
    { label: "매출 성장률", value: formatPercent(metrics?.revenueGrowth), detail: "최근 기간 전년 대비" },
    { label: "EPS 성장률", value: formatPercent(metrics?.epsGrowth), detail: "최근 기간 전년 대비" },
    { label: "FCF 마진", value: formatPercent(metrics?.fcfMargin), detail: "잉여현금흐름 ÷ 매출" },
    { label: "부채비율", value: formatPercent(metrics?.debtToEquity), detail: "총부채 ÷ 자본" },
  ];
}

function TrendRows({ financials }: { financials: Financials }) {
  const periods = [...financials.annual].reverse();
  if (!periods.length) return <p className="muted">연간 추이 데이터가 없습니다.</p>;
  const maxRevenue = Math.max(...periods.map((item) => Math.abs(item.revenue.value ?? 0)), 1);
  return (
    <div className="trend-list" aria-label="연간 수익성과 성장 추이">
      {periods.map((period) => {
        const revenue = period.revenue.value;
        const operating = period.operatingIncome.value;
        const net = period.netIncome.value;
        return (
          <div className="trend-row" key={`${period.form}-${period.periodEnd}`}>
            <span>{period.label}</span>
            <div className="trend-track" aria-hidden="true">
              <i style={{ width: revenue === null ? "0%" : `${Math.max(2, Math.abs(revenue) / maxRevenue * 100)}%` }} />
            </div>
            <strong title={revenue === null ? "매출 원천 값 없음" : `매출 원본 값 ${revenue}`}>{formatCompact(revenue)}</strong>
            <small>영업 {formatCompact(operating)} · 순이익 {formatCompact(net)}</small>
          </div>
        );
      })}
    </div>
  );
}

export function EquityDashboard({ defaultSymbol, pollInterval }: { defaultSymbol: string; pollInterval: number }) {
  const [symbol, setSymbol] = useState(defaultSymbol);
  const [query, setQuery] = useState("");
  const [activeResult, setActiveResult] = useState(0);
  const [recentSymbols, setRecentSymbols] = useState<string[]>([]);
  const [range, setRange] = useState<ChartRange>("1D");

  useEffect(() => {
    let stored: string[] = [];
    try {
      const parsed = JSON.parse(window.localStorage.getItem("equity-lens:recent-symbols") || "[]");
      if (Array.isArray(parsed)) stored = parsed.filter((item): item is string => typeof item === "string" && Boolean(validSymbol(item))).slice(0, 5);
    } catch {
      stored = [];
    }
    const timer = window.setTimeout(() => {
      setRecentSymbols(stored);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [defaultSymbol]);

  useEffect(() => {
    const syncSymbolFromUrl = () => {
      const requested = new URL(window.location.href).searchParams.get("symbol");
      setSymbol(validSymbol(requested || "") || defaultSymbol);
      setQuery("");
      setActiveResult(0);
      setRange("1D");
    };
    window.addEventListener("popstate", syncSymbolFromUrl);
    return () => window.removeEventListener("popstate", syncSymbolFromUrl);
  }, [defaultSymbol]);

  const deferredQuery = useDeferredValue(query.trim());
  const searchKey = deferredQuery ? `/api/search?q=${encodeURIComponent(deferredQuery)}` : null;

  const selectSymbol = (value: string) => {
    const next = validSymbol(value);
    if (!next) return;
    setSymbol(next);
    setQuery("");
    setActiveResult(0);
    setRange("1D");
    const recent = [next, ...recentSymbols.filter((item) => item !== next)].slice(0, 5);
    setRecentSymbols(recent);
    window.localStorage.setItem("equity-lens:recent-symbols", JSON.stringify(recent));
    const url = new URL(window.location.href);
    url.searchParams.set("symbol", next);
    window.history.pushState({}, "", url);
  };

  const overview = useSWR<OverviewResponse, Error>(`/api/stocks/${symbol}/overview`, dashboardFetcher, {
    revalidateOnFocus: false,
  });
  const quoteReady = Boolean(overview.data || overview.error);
  const quote = useSWR<QuoteResponse, Error>(quoteReady ? `/api/stocks/${symbol}/quote` : null, dashboardFetcher, {
    fallbackData: overview.data?.quote ? {
      quote: overview.data.quote,
      market: overview.data.market,
      marketStatusUnavailable: Boolean(overview.data.errors.market),
      fetchedAt: overview.data.fetchedAt,
    } : undefined,
    revalidateOnMount: !overview.data?.quote,
    refreshWhenHidden: false,
    refreshInterval: (latest) => {
      if (typeof document !== "undefined" && document.hidden) return 0;
      if (latest?.market?.isOpen) return pollInterval;
      return latest?.market === null ? 60_000 : 0;
    },
  });
  const chart = useSWR<ChartSeries, Error>(`/api/stocks/${symbol}/chart?range=${range}`, dashboardFetcher);
  const financials = useSWR<Financials, Error>(`/api/stocks/${symbol}/financials`, dashboardFetcher, { revalidateOnFocus: false });
  const companyNews = useSWR<NewsResponse, Error>(`/api/stocks/${symbol}/news`, dashboardFetcher, { revalidateOnFocus: false });
  const macro = useSWR<MacroSnapshot, Error>("/api/macro", dashboardFetcher, { revalidateOnFocus: false });
  const fedNews = useSWR<FedNewsResponse, Error>("/api/macro/news", dashboardFetcher, { revalidateOnFocus: false });
  const search = useSWR<SearchResponse, Error>(searchKey, dashboardFetcher);

  const profile = overview.data?.profile;
  const currentQuote = quote.data?.quote || overview.data?.quote || null;
  const currentPrice = currentQuote?.current ?? null;
  const market = quote.data ? quote.data.market : overview.data?.market ?? null;
  const financialCurrency = financials.data?.currency.toUpperCase();
  const marketCurrency = profile?.currency?.toUpperCase();
  const currencyMatches = Boolean(financialCurrency && marketCurrency && financialCurrency === marketCurrency);
  const metricPrice = currencyMatches ? currentPrice : null;
  const metrics = useMemo(() => {
    if (!financials.data) return null;
    return calculateInvestmentMetrics(
      { ...financials.data.inputs, price: metricPrice },
      new Date(financials.data.fetchedAt),
    );
  }, [financials.data, metricPrice]);
  const score = useMemo<ScoreCardData | null>(() => {
    if (!metrics || !financials.data) return null;
    const inputs = financials.data.inputs;
    const result = calculateInvestmentScore(
      {
        ...metrics,
        negativeEquity: inputs.equity !== null && inputs.equity < 0,
        debtAndInterestFreeWithPositiveOperatingIncome:
          inputs.longTermDebt !== null && Math.abs(inputs.longTermDebt) < 1 &&
          inputs.interestExpense !== null && Math.abs(inputs.interestExpense) < 1 &&
          inputs.ttmOperatingIncome !== null && inputs.ttmOperatingIncome > 0,
      },
      financials.data.fetchedAt,
    );
    return {
      score: result.score,
      label: result.scoreLabel,
      confidence: result.confidenceLabel,
      provisional: result.isProvisional,
      coverage: result.coverage,
      asOfDate: result.asOfDate || financials.data.fetchedAt,
      positives: result.positiveFactors.map((item) => item.summary),
      negatives: result.negativeFactors.map((item) => item.summary),
      missing: result.missingMetrics.map((item) => item.label),
    };
  }, [financials.data, metrics]);
  const cards = metricCards(metrics, financials.data?.currency || "USD");
  const results = search.data?.results ?? [];
  const direction = currentQuote?.change === null || currentQuote?.change === undefined
    ? "unknown"
    : currentQuote.change > 0
      ? "up"
      : currentQuote.change < 0
        ? "down"
        : "flat";
  const companyError = overview.error && !overview.data && !currentQuote ? overview.error : undefined;
  const quoteError = quote.error?.message || overview.data?.errors.quote?.message;
  const marketUnavailable = market === null && Boolean(
    quote.data?.marketStatusUnavailable || overview.data?.errors.market,
  );
  const currencyWarning = currentQuote && financials.data && !currencyMatches
    ? marketCurrency
      ? `시장 가격 통화(${marketCurrency})와 SEC 공시 통화(${financialCurrency})가 달라 PER·PBR 평가에서 가격을 제외했습니다.`
      : "시장 가격 통화를 확인할 수 없어 PER·PBR 평가에서 가격을 제외했습니다."
    : null;

  return (
    <div className="equity-app">
      <header className="app-header">
        <a className="equity-brand" href="#top" aria-label="Equity Lens 홈">
          <span className="brand-lens" aria-hidden="true">EL</span>
          <span><strong>Equity Lens</strong><small>미국 주식 리서치 보조</small></span>
        </a>
        <nav aria-label="대시보드 섹션">
          <a href="#chart">차트</a>
          <a href="#metrics">핵심 지표</a>
          <a href="#statements">재무제표</a>
          <a href="#company-news">기사</a>
          <a href="#macro">거시경제</a>
        </nav>
      </header>

      <main id="top">
        <section className="search-hero" aria-labelledby="search-title">
          <div>
            <p className="eyebrow">One-screen equity research</p>
            <h1 id="search-title">기업의 시장·재무·거시 맥락을 한눈에</h1>
            <p>미국 증시에 상장되고 SEC 공시를 제출하는 보통주를 중심으로 제공합니다.</p>
          </div>
          <form
            className="symbol-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              selectSymbol(results[activeResult]?.symbol || query);
            }}
          >
            <label htmlFor="symbol-search">종목 심볼 또는 회사명 검색</label>
            <div className="search-control">
              <input
                id="symbol-search"
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActiveResult(0); }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" && results.length) { event.preventDefault(); setActiveResult((value) => (value + 1) % results.length); }
                  if (event.key === "ArrowUp" && results.length) { event.preventDefault(); setActiveResult((value) => (value - 1 + results.length) % results.length); }
                  if (event.key === "Escape") setQuery("");
                }}
                type="search"
                role="combobox"
                aria-autocomplete="list"
                autoComplete="off"
                aria-controls="search-results"
                aria-expanded={Boolean(query && (results.length || search.isLoading))}
                aria-activedescendant={results[activeResult] ? `search-result-${activeResult}` : undefined}
                placeholder="예: AAPL 또는 Apple"
              />
              <button type="submit">조회</button>
            </div>
            {query ? (
              <div className="search-results" id="search-results" role="listbox" aria-label="종목 검색 결과">
                {search.isLoading ? <span className="search-message">검색 중…</span> : null}
                {search.error ? <span className="search-message">{search.error.message}</span> : null}
                {!search.isLoading && !search.error && results.length === 0 ? <span className="search-message">검색 결과가 없습니다.</span> : null}
                {results.map((item, index) => (
                  <button
                    id={`search-result-${index}`}
                    type="button"
                    role="option"
                    aria-selected={activeResult === index}
                    className={activeResult === index ? "active" : ""}
                    key={`${item.symbol}-${item.name}`}
                    onMouseEnter={() => setActiveResult(index)}
                    onClick={() => selectSymbol(item.symbol)}
                  >
                    <strong>{item.symbol}</strong><span>{item.name}</span><small>{item.exchange} · {item.type}</small>
                  </button>
                ))}
              </div>
            ) : null}
          </form>
          {recentSymbols.length ? (
            <div className="recent-symbols" aria-label="최근 선택 종목">
              <span>최근 선택</span>
              {recentSymbols.map((item) => <button type="button" key={item} onClick={() => selectSymbol(item)}>{item}</button>)}
            </div>
          ) : null}
        </section>

        <div className="dashboard-grid company-grid" aria-live="polite">
          <section className="company-card" aria-labelledby="company-title">
            <InlineState loading={overview.isLoading && !overview.data && !currentQuote} error={companyError}>
              <div className="company-heading">
                <div>
                  <p className="company-meta">{profile?.exchange || "거래소 확인 불가"} · {profile?.industry || "산업 분류 확인 불가"} · {profile?.currency || "통화 확인 불가"}</p>
                  <h2 id="company-title">{profile?.name || symbol} <span>{symbol}</span></h2>
                </div>
                <span className={`market-badge ${market === null ? "unknown" : market.isOpen ? "open" : "closed"}`}>
                  {market === null ? "시장 상태 확인 불가" : market.isOpen ? "시장 개장" : "시장 마감"}
                </span>
              </div>
              <div className="quote-line">
                <strong>{formatPrice(currentQuote?.current, profile?.currency)}</strong>
                <span className={direction}>
                  {direction === "unknown" ? "등락 확인 불가" : (
                    <>{direction === "up" ? "↑ +" : direction === "down" ? "↓ " : "→ "}
                    {formatDecimal(currentQuote?.change, "")} ({currentQuote?.changePercent !== null && currentQuote?.changePercent !== undefined && currentQuote.changePercent > 0 ? "+" : ""}{formatDecimal(currentQuote?.changePercent, "%")})</>
                  )}
                </span>
              </div>
              <p className="quote-status">{quoteFreshness(currentQuote, market, Boolean(quote.error))} · 데이터 시각 {formatDate(currentQuote?.providerTimestamp, true)} · 최근 조회 {formatDate(currentQuote?.fetchedAt, true)}</p>
              <dl className="quote-stats">
                <div><dt>시가</dt><dd>{formatPrice(currentQuote?.open, profile?.currency)}</dd></div>
                <div><dt>고가</dt><dd>{formatPrice(currentQuote?.high, profile?.currency)}</dd></div>
                <div><dt>저가</dt><dd>{formatPrice(currentQuote?.low, profile?.currency)}</dd></div>
                <div><dt>전일 종가</dt><dd>{formatPrice(currentQuote?.previousClose, profile?.currency)}</dd></div>
              </dl>
              {quote.error && currentQuote ? <div className="inline-warning" role="status">현재가 갱신에 실패해 마지막 성공 데이터를 표시합니다.</div> : null}
              {!currentQuote && quoteError ? <div className="inline-warning" role="status">{quoteError}</div> : null}
              {marketUnavailable ? <div className="inline-warning" role="status">시장 상태를 확인하지 못해 저빈도로 현재가 갱신을 재시도합니다.</div> : null}
              {overview.data?.errors.profile ? <div className="inline-warning" role="status">{overview.data.errors.profile.message}</div> : null}
            </InlineState>
          </section>
          <ScoreCard
            data={score}
            loading={financials.isLoading && !financials.data}
            error={!financials.data ? financials.error?.message : undefined}
          />
        </div>

        <section className="panel chart-panel" id="chart" aria-labelledby="chart-title">
          <div className="section-heading split-heading">
            <div><p className="eyebrow">Price action</p><h2 id="chart-title">주가 차트</h2><p>현재가 수신 시 마지막 캔들을 갱신합니다.</p></div>
            {chart.data ? <span className="freshness">최근 조회 {formatDate(chart.data.fetchedAt, true)}</span> : null}
            <div className="range-tabs" aria-label="차트 기간 선택">
              {CHART_RANGES.map((item) => <button type="button" key={item} className={range === item ? "active" : ""} aria-pressed={range === item} onClick={() => setRange(item)}>{item}</button>)}
            </div>
          </div>
          <InlineState loading={chart.isLoading && !chart.data} error={chart.data ? undefined : chart.error} empty={Boolean(chart.data && chart.data.candles.length === 0)}>
            {chart.data ? <StockChart symbol={chart.data.symbol} candles={chart.data.candles} quote={currentQuote} currency={profile?.currency ?? null} /> : <span />}
          </InlineState>
          {chart.error && chart.data ? <div className="inline-warning" role="status">차트 갱신에 실패해 마지막 성공 데이터를 표시합니다.</div> : null}
        </section>

        <section className="panel" id="metrics" aria-labelledby="metrics-title">
          <div className="section-heading split-heading">
            <div><p className="eyebrow">Investment metrics</p><h2 id="metrics-title">핵심 투자지표</h2><p>현재가와 SEC 공시 원천 기간을 조합해 계산합니다.</p></div>
            {financials.data ? <span className="freshness">공시 기준 {formatDate(financials.data.latestPeriodEnd)} · 조회 {formatDate(financials.data.fetchedAt, true)}</span> : null}
          </div>
          <InlineState loading={financials.isLoading && !financials.data} error={financials.data ? undefined : financials.error} empty={Boolean(financials.data && !financials.data.annual.length && !financials.data.quarterly.length)}>
            <div className="metric-grid">
              {cards.map((card) => <article className="metric-card" key={card.label}><span>{card.label}</span><strong>{card.value}</strong><p>{card.detail}</p></article>)}
            </div>
          </InlineState>
          {financials.error && financials.data ? <div className="inline-warning" role="status">재무 데이터 갱신에 실패해 마지막 성공 데이터를 표시합니다.</div> : null}
          {currencyWarning || financials.data?.warnings.length ? (
            <div className="inline-warning" role="status">
              <ul>
                {currencyWarning ? <li>{currencyWarning}</li> : null}
                {financials.data?.warnings.map((warning) => <li key={warning}>{warning}</li>)}
              </ul>
            </div>
          ) : null}
        </section>

        <div className="dashboard-grid analysis-grid">
          <section className="panel" aria-labelledby="growth-title">
            <div className="section-heading"><p className="eyebrow">Earnings quality</p><h2 id="growth-title">수익성과 성장 추이</h2><p>연간 매출 규모와 영업·순이익 흐름을 함께 봅니다.</p></div>
            <InlineState loading={financials.isLoading && !financials.data} error={financials.data ? undefined : financials.error}>
              {financials.data ? <TrendRows financials={financials.data} /> : <span />}
            </InlineState>
          </section>
          <section className="panel" aria-labelledby="safety-title">
            <div className="section-heading"><p className="eyebrow">Cash & safety</p><h2 id="safety-title">현금창출과 재무안전성</h2><p>현금흐름과 상환 여력을 같은 맥락에서 확인합니다.</p></div>
            <InlineState loading={financials.isLoading && !financials.data} error={financials.data ? undefined : financials.error}>
              {financials.data ? (
                <dl className="safety-list">
                  <div><dt>영업현금흐름</dt><dd>{formatCompact(financials.data.inputs.operatingCashFlow)}</dd></div>
                  <div><dt>잉여현금흐름</dt><dd>{formatCompact(metrics?.fcf)}</dd></div>
                  <div><dt>유동비율</dt><dd>{formatDecimal(metrics?.currentRatio, "배")}</dd></div>
                  <div><dt>이자보상배율</dt><dd>{formatDecimal(metrics?.interestCoverage, "배")}</dd></div>
                </dl>
              ) : <span />}
            </InlineState>
          </section>
        </div>

        {financials.data ? <FinancialStatements financials={financials.data} /> : (
          <section className="panel"><InlineState loading={financials.isLoading} error={financials.error}><span /></InlineState></section>
        )}

        <CompanyNews items={companyNews.data?.items ?? []} loading={companyNews.isLoading} error={companyNews.error} fetchedAt={companyNews.data?.fetchedAt} />
        <MacroSection
          data={macro.data}
          news={fedNews.data?.items ?? []}
          macroLoading={macro.isLoading}
          newsLoading={fedNews.isLoading}
          macroError={macro.error}
          newsError={fedNews.error}
          newsFetchedAt={fedNews.data?.fetchedAt}
        />

        <footer className="equity-footer">
          <div><strong>데이터 출처</strong><p>시장·기업 기사: Finnhub · 재무·공시: SEC EDGAR · 거시: FRED · 통화정책 소식: Federal Reserve RSS</p></div>
          <div><strong>최신성</strong><p>각 섹션은 독립적으로 갱신되며 공급자 관측·게시·공시 시각을 따로 표시합니다.</p></div>
          <div><strong>면책</strong><p>Equity Lens의 점수와 해석은 투자 권유가 아닌 정보 제공용이며, 투자 판단의 책임은 이용자에게 있습니다.</p></div>
          <p className="footer-note">업종별 적정 밸류에이션 차이를 완전히 반영하지 않은 범용 정량 모델입니다.</p>
        </footer>
      </main>
      <div className="sr-status" aria-live="polite">현재 {symbol} 정보를 표시 중입니다.</div>
    </div>
  );
}
