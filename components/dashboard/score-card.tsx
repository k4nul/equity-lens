import { formatDate } from "@/components/dashboard/format";

export type ScoreCardData = {
  score: number | null;
  label: string | null;
  confidence: string;
  provisional: boolean;
  coverage: number;
  asOfDate: string;
  positives: string[];
  negatives: string[];
  missing: string[];
};

export function ScoreCard({ data, loading = false, error }: { data: ScoreCardData | null; loading?: boolean; error?: string }) {
  if (loading || error) {
    return (
      <article className="score-card score-empty" aria-labelledby="score-title" aria-live="polite">
        <p className="eyebrow">Quantitative lens</p>
        <h2 id="score-title">투자매력도</h2>
        <strong className="score-value">{loading ? "산정 준비 중" : "현재 산정 불가"}</strong>
        <p>{loading ? "SEC 재무 데이터를 불러오고 있습니다." : error}</p>
        <p className="disclaimer">점수와 해석은 투자 권유가 아닌 정보 제공용입니다.</p>
      </article>
    );
  }
  if (!data) {
    return (
      <article className="score-card score-empty" aria-labelledby="score-title">
        <p className="eyebrow">Quantitative lens</p>
        <h2 id="score-title">투자매력도</h2>
        <strong className="score-value">평가 데이터 부족</strong>
        <p>재무 데이터가 준비되면 커버리지를 반영한 정량 점수를 계산합니다.</p>
        <p className="disclaimer">점수와 해석은 투자 권유가 아닌 정보 제공용입니다.</p>
      </article>
    );
  }
  const scoreAvailable = data.score !== null;
  return (
    <article className="score-card" aria-labelledby="score-title">
      <div className="score-topline">
        <div>
          <p className="eyebrow">Quantitative lens</p>
          <h2 id="score-title">투자매력도</h2>
        </div>
        <span className="confidence-badge">{data.provisional ? "잠정 점수 · " : ""}신뢰도 {data.confidence}</span>
      </div>
      <div className="score-hero">
        <strong className="score-value">{scoreAvailable ? `${data.score}점` : "평가 데이터 부족"}</strong>
        {data.label ? <span>{data.label}</span> : null}
      </div>
      <div className="coverage" aria-label={`평가 데이터 커버리지 ${Math.round(data.coverage * 100)}%`}>
        <div><span style={{ width: `${Math.min(100, Math.max(0, data.coverage * 100))}%` }} /></div>
        <p>커버리지 {Math.round(data.coverage * 100)}% · 산정 기준일 {formatDate(data.asOfDate)}</p>
      </div>
      <div className="factor-grid">
        <div>
          <h3>긍정 요인</h3>
          {data.positives.length ? <ol>{data.positives.slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ol> : <p>충분한 요인이 없습니다.</p>}
        </div>
        <div>
          <h3>부정 요인</h3>
          {data.negatives.length ? <ol>{data.negatives.slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ol> : <p>확인된 주요 요인이 없습니다.</p>}
        </div>
      </div>
      {data.missing.length ? (
        <details className="missing-details">
          <summary>결측 지표 {data.missing.length}개</summary>
          <p>{data.missing.join(" · ")}</p>
        </details>
      ) : null}
      <p className="model-limit">업종별 적정 밸류에이션 차이를 완전히 반영하지 않은 범용 정량 모델입니다.</p>
      <p className="disclaimer">점수와 해석은 투자 권유가 아닌 정보 제공용입니다.</p>
    </article>
  );
}
