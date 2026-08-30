import { formatDate, formatDecimal } from "@/components/dashboard/format";
import { InlineState } from "@/components/dashboard/async-state";
import type { FedNewsItem, MacroIndicator, MacroSnapshot } from "@/lib/types";

function MacroCard({ item }: { item: MacroIndicator }) {
  return (
    <article className="macro-card">
      <span>{item.label}</span>
      <strong>{item.value === null ? "결측" : formatDecimal(item.value, item.unit === "%" ? "%" : ` ${item.unit}`, 2)}</strong>
      <p>{item.missingReason || `관측일 ${formatDate(item.observedAt)}`}</p>
      <small>조회 {formatDate(item.fetchedAt, true)}</small>
    </article>
  );
}

export function MacroSection({
  data,
  news,
  macroLoading,
  newsLoading,
  macroError,
  newsError,
  newsFetchedAt,
}: {
  data?: MacroSnapshot;
  news: FedNewsItem[];
  macroLoading: boolean;
  newsLoading: boolean;
  macroError?: Error;
  newsError?: Error;
  newsFetchedAt?: string;
}) {
  const indicators = data
    ? [
        data.targetRateLower,
        data.targetRateUpper,
        data.effectiveRate,
        data.cpiYearOverYear,
        data.unemploymentRate,
        data.realGdpGrowth,
        data.treasury10Year,
      ]
    : [];
  const partialErrorCount = Object.keys(data?.errors ?? {}).length;
  return (
    <>
      <section className="panel" id="macro" aria-labelledby="macro-title">
        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow">US macro</p>
            <h2 id="macro-title">미국 거시경제</h2>
            <p>빈도가 다른 시계열은 각 카드의 실제 관측일을 따로 표시합니다.</p>
          </div>
          {data ? <span className="freshness">최근 조회 {formatDate(data.fetchedAt, true)}</span> : null}
        </div>
        <InlineState loading={macroLoading && !data} error={data ? undefined : macroError} empty={!data}>
          <div className="macro-grid">
            {indicators.map((item) => <MacroCard item={item} key={item.id} />)}
          </div>
        </InlineState>
        {data && partialErrorCount > 0 ? (
          <div className="inline-warning" role="status">FRED 시계열 {partialErrorCount}개를 갱신하지 못했습니다. 결측 카드의 사유를 확인해 주세요.</div>
        ) : null}
        {macroError && data ? <div className="inline-warning" role="status">거시지표 갱신에 실패해 마지막 성공 데이터를 표시합니다.</div> : null}
      </section>

      <section className="panel" id="fed-news" aria-labelledby="fed-news-title">
        <div className="section-heading split-heading">
          <div>
            <p className="eyebrow">Federal Reserve</p>
            <h2 id="fed-news-title">금리·통화정책 최신 소식</h2>
            <p>Federal Reserve 공식 통화정책 보도자료 RSS를 사용합니다.</p>
          </div>
          {newsFetchedAt ? <span className="freshness">최근 조회 {formatDate(newsFetchedAt, true)}</span> : null}
        </div>
        <InlineState loading={newsLoading && news.length === 0} error={news.length ? undefined : newsError} empty={!newsLoading && !newsError && news.length === 0}>
          <div className="fed-list">
            {news.slice(0, 8).map((item) => (
              <article key={item.id}>
                <time dateTime={item.publishedAt}>{formatDate(item.publishedAt)}</time>
                <div>
                  <h3>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
                  </h3>
                  <p>{item.summary}</p>
                </div>
                <a className="text-link" href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`${item.title} 원문 새 탭에서 보기`}>
                  원문 ↗
                </a>
              </article>
            ))}
          </div>
        </InlineState>
        {newsError && news.length ? <div className="inline-warning" role="status">통화정책 소식 갱신에 실패해 마지막 성공 데이터를 표시합니다.</div> : null}
      </section>
    </>
  );
}
