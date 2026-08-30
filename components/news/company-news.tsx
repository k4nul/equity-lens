import { formatDate } from "@/components/dashboard/format";
import { InlineState } from "@/components/dashboard/async-state";
import type { NewsArticle } from "@/lib/types";

export function CompanyNews({
  items,
  loading,
  error,
  fetchedAt,
}: {
  items: NewsArticle[];
  loading: boolean;
  error?: Error;
  fetchedAt?: string;
}) {
  return (
    <section className="panel" id="company-news" aria-labelledby="company-news-title">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">Company news</p>
          <h2 id="company-news-title">기업 관련 최신 기사</h2>
          <p>공급자 게시 시각을 기준으로 다시 정렬한 최신 기사입니다.</p>
        </div>
        {fetchedAt ? <span className="freshness">최근 조회 {formatDate(fetchedAt, true)}</span> : null}
      </div>
      <InlineState loading={loading && items.length === 0} error={items.length ? undefined : error} empty={!loading && !error && items.length === 0}>
        <div className="news-grid">
          {items.slice(0, 8).map((article) => (
            <article className="news-card" key={`${article.id}-${article.publishedAt}`}>
              <div className="news-meta">
                <span>{article.source}</span>
                <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, true)}</time>
              </div>
              <h3>
                <a href={article.url} target="_blank" rel="noopener noreferrer">
                  {article.headline}
                </a>
              </h3>
              <p>{article.summary}</p>
              <a className="text-link" href={article.url} target="_blank" rel="noopener noreferrer">
                원문 새 탭에서 보기 ↗
              </a>
            </article>
          ))}
        </div>
      </InlineState>
      {error && items.length ? <div className="inline-warning" role="status">기사 갱신에 실패해 마지막 성공 데이터를 표시합니다.</div> : null}
    </section>
  );
}
