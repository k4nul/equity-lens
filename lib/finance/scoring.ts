import {
  COVERAGE_THRESHOLDS,
  SCORE_LABEL_THRESHOLDS,
  SCORING_CATEGORIES,
  SCORING_RULES,
  TOTAL_SCORING_WEIGHT,
  type ScoreBand,
  type ScoringCategoryId,
  type ScoringRule,
  type ScoringRuleId,
} from "./scoring-rules";

export type ScoringInput = {
  roe: number | null;
  roa: number | null;
  eps: number | null;
  bps: number | null;
  epsGrowth: number | null;
  per: number | null;
  pbr: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  interestCoverage: number | null;
  revenueGrowth: number | null;
  fcfMargin: number | null;
  bpsGrowth: number | null;
  dilutionRate: number | null;
  filingAgeDays: number | null;
  /** 자본이 음수지만 부채비율 계산값이 결측인 경우에도 명세대로 0점을 부여한다. */
  negativeEquity?: boolean;
  /** 부채와 이자비용이 사실상 없고 영업이익이 양수인 경우에만 true로 전달한다. */
  debtAndInterestFreeWithPositiveOperatingIncome?: boolean;
};

export type MetricScoreStatus = "available" | "missing" | "not-meaningful";

export type MetricScore = {
  id: ScoringRuleId;
  category: ScoringCategoryId;
  categoryLabel: string;
  label: string;
  value: number | null;
  weight: number;
  earnedWeight: number | null;
  availableWeight: number;
  status: MetricScoreStatus;
  reason: string;
};

export type ScoreFactor = {
  id: ScoringRuleId;
  label: string;
  categoryLabel: string;
  earnedWeight: number;
  maxWeight: number;
  impact: number;
  summary: string;
};

export type MissingScoreMetric = {
  id: ScoringRuleId;
  label: string;
  weight: number;
  status: Exclude<MetricScoreStatus, "available">;
  reason: string;
};

export type ScoreConfidence = "high" | "medium" | "low" | "insufficient";

export type ScoringResult = {
  status: "scored" | "insufficient-data";
  score: number | null;
  scoreLabel: "매우 우수" | "우수" | "중립" | "주의" | "취약" | null;
  earnedWeight: number;
  availableWeight: number;
  coverage: number;
  coveragePercent: number;
  confidence: ScoreConfidence;
  confidenceLabel: "높음" | "보통" | "낮음" | "평가 데이터 부족";
  isProvisional: boolean;
  asOfDate: string | null;
  positiveFactors: ScoreFactor[];
  negativeFactors: ScoreFactor[];
  missingMetrics: MissingScoreMetric[];
  breakdown: MetricScore[];
  limitation: string;
  disclaimer: string;
};

export const SCORING_MODEL_LIMITATION =
  "업종별 적정 밸류에이션 차이를 완전히 반영하지 않은 범용 정량 모델입니다.";

export const SCORING_INFORMATION_DISCLAIMER =
  "모든 점수와 해석은 투자 권유가 아닌 정보 제공용이며, 투자 판단의 유일한 근거로 사용할 수 없습니다.";

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isWithinBand(value: number, band: ScoreBand): boolean {
  const aboveMinimum =
    band.min === undefined
      ? true
      : band.minInclusive === false
        ? value > band.min
        : value >= band.min;
  const belowMaximum =
    band.max === undefined
      ? true
      : band.maxInclusive === false
        ? value < band.max
        : value <= band.max;

  return aboveMinimum && belowMaximum;
}

function unavailable(
  rule: ScoringRule,
  status: Exclude<MetricScoreStatus, "available">,
  reason: string,
  value: number | null = null,
): MetricScore {
  return {
    id: rule.id,
    category: rule.category,
    categoryLabel: SCORING_CATEGORIES[rule.category].label,
    label: rule.label,
    value,
    weight: rule.weight,
    earnedWeight: null,
    availableWeight: 0,
    status,
    reason,
  };
}

function available(
  rule: ScoringRule,
  value: number | null,
  earnedWeight: number,
  reason: string,
): MetricScore {
  return {
    id: rule.id,
    category: rule.category,
    categoryLabel: SCORING_CATEGORIES[rule.category].label,
    label: rule.label,
    value,
    weight: rule.weight,
    earnedWeight,
    availableWeight: rule.weight,
    status: "available",
    reason,
  };
}

function findRule(ruleId: ScoringRuleId): ScoringRule {
  const rule = SCORING_RULES.find((candidate) => candidate.id === ruleId);

  if (!rule) {
    throw new Error(`Unknown scoring rule: ${ruleId}`);
  }

  return rule;
}

export function evaluateMetricScore(
  ruleId: ScoringRuleId,
  input: ScoringInput,
): MetricScore {
  const rule = findRule(ruleId);

  if (rule.id === "per") {
    if (!isFiniteNumber(input.eps)) {
      return unavailable(rule, "missing", "TTM EPS가 없어 PER 평가 기준을 확인할 수 없습니다.");
    }
    if (input.eps <= 0) {
      return unavailable(rule, "not-meaningful", "TTM EPS가 0 이하이므로 PER은 평가에서 제외합니다.", input.per);
    }
  }

  if (rule.id === "pbr") {
    if (!isFiniteNumber(input.bps)) {
      return unavailable(rule, "missing", "BPS가 없어 PBR 평가 기준을 확인할 수 없습니다.");
    }
    if (input.bps <= 0) {
      return unavailable(rule, "not-meaningful", "BPS가 0 이하이므로 PBR은 평가에서 제외합니다.", input.pbr);
    }
  }

  if (rule.id === "debtToEquity") {
    if (input.negativeEquity === true || (isFiniteNumber(input.debtToEquity) && input.debtToEquity < 0)) {
      return available(rule, input.debtToEquity, 0, "자본이 음수여서 부채비율 항목은 0점입니다.");
    }
  }

  if (
    rule.id === "interestCoverage" &&
    input.debtAndInterestFreeWithPositiveOperatingIncome === true
  ) {
    return available(
      rule,
      input.interestCoverage,
      rule.weight,
      "부채와 이자비용이 사실상 없고 영업이익이 양수여서 만점입니다.",
    );
  }

  const value = input[rule.metric];

  if (!isFiniteNumber(value)) {
    return unavailable(rule, "missing", `${rule.label} 계산에 필요한 신뢰 가능한 값이 없습니다.`);
  }

  if ((rule.id === "per" || rule.id === "pbr") && value <= 0) {
    return unavailable(rule, "not-meaningful", `${rule.label}이 0 이하이므로 평가에서 제외합니다.`, value);
  }

  if (rule.id === "filingAgeDays" && value < 0) {
    return unavailable(rule, "missing", "재무기간 종료일이 산정 기준일보다 늦어 공시 최신성을 평가할 수 없습니다.", value);
  }

  const band = rule.bands.find((candidate) => isWithinBand(value, candidate));

  if (!band) {
    return unavailable(rule, "not-meaningful", `${rule.label} 값이 유효한 점수 구간에 포함되지 않습니다.`, value);
  }

  return available(rule, value, band.points, band.label);
}

function getConfidence(coverage: number): {
  confidence: ScoreConfidence;
  confidenceLabel: ScoringResult["confidenceLabel"];
  isProvisional: boolean;
} {
  if (coverage >= COVERAGE_THRESHOLDS.high) {
    return { confidence: "high", confidenceLabel: "높음", isProvisional: false };
  }
  if (coverage >= COVERAGE_THRESHOLDS.medium) {
    return { confidence: "medium", confidenceLabel: "보통", isProvisional: false };
  }
  if (coverage >= COVERAGE_THRESHOLDS.minimumForScore) {
    return { confidence: "low", confidenceLabel: "낮음", isProvisional: true };
  }
  return {
    confidence: "insufficient",
    confidenceLabel: "평가 데이터 부족",
    isProvisional: false,
  };
}

export function getInvestmentScoreLabel(
  score: number,
): Exclude<ScoringResult["scoreLabel"], null> {
  const threshold = SCORE_LABEL_THRESHOLDS.find((candidate) => score >= candidate.min);
  return threshold?.label ?? "취약";
}

function toFactor(metric: MetricScore, kind: "positive" | "negative"): ScoreFactor {
  const earnedWeight = metric.earnedWeight ?? 0;
  const impact = kind === "positive" ? earnedWeight : metric.weight - earnedWeight;
  const detail = `${earnedWeight}/${metric.weight}점`;

  return {
    id: metric.id,
    label: metric.label,
    categoryLabel: metric.categoryLabel,
    earnedWeight,
    maxWeight: metric.weight,
    impact,
    summary:
      kind === "positive"
        ? `${metric.label} ${detail}`
        : `${metric.label} ${detail} · 미획득 ${metric.weight - earnedWeight}점`,
  };
}

function selectFactors(breakdown: MetricScore[]): {
  positiveFactors: ScoreFactor[];
  negativeFactors: ScoreFactor[];
} {
  const availableMetrics = breakdown.filter(
    (metric): metric is MetricScore & { earnedWeight: number } =>
      metric.status === "available" && metric.earnedWeight !== null,
  );

  const positiveFactors = availableMetrics
    .filter((metric) => metric.earnedWeight / metric.weight >= 0.5)
    .sort(
      (left, right) =>
        right.earnedWeight - left.earnedWeight ||
        right.earnedWeight / right.weight - left.earnedWeight / left.weight ||
        SCORING_RULES.findIndex((rule) => rule.id === left.id) -
          SCORING_RULES.findIndex((rule) => rule.id === right.id),
    )
    .slice(0, 3)
    .map((metric) => toFactor(metric, "positive"));

  const negativeFactors = availableMetrics
    .filter((metric) => metric.earnedWeight / metric.weight < 0.5)
    .sort(
      (left, right) =>
        right.weight - right.earnedWeight - (left.weight - left.earnedWeight) ||
        left.earnedWeight / left.weight - right.earnedWeight / right.weight ||
        SCORING_RULES.findIndex((rule) => rule.id === left.id) -
          SCORING_RULES.findIndex((rule) => rule.id === right.id),
    )
    .slice(0, 3)
    .map((metric) => toFactor(metric, "negative"));

  return { positiveFactors, negativeFactors };
}

function clampScore(score: number): number {
  return Math.min(100, Math.max(0, score));
}

export function calculateInvestmentScore(
  input: ScoringInput,
  asOfDate?: string,
): ScoringResult {
  const breakdown = SCORING_RULES.map((rule) => evaluateMetricScore(rule.id, input));
  const availableWeight = breakdown.reduce(
    (total, metric) => total + metric.availableWeight,
    0,
  );
  const earnedWeight = breakdown.reduce(
    (total, metric) => total + (metric.earnedWeight ?? 0),
    0,
  );
  const coverage = availableWeight / TOTAL_SCORING_WEIGHT;
  const coveragePercent = Math.round(coverage * 100);
  const { confidence, confidenceLabel, isProvisional } = getConfidence(coverage);
  const hasEnoughData = coverage >= COVERAGE_THRESHOLDS.minimumForScore;
  const normalizedScore =
    hasEnoughData && availableWeight > 0
      ? clampScore(Math.round((earnedWeight / availableWeight) * 100))
      : null;
  const { positiveFactors, negativeFactors } = selectFactors(breakdown);
  const missingMetrics = breakdown
    .filter(
      (metric): metric is MetricScore & {
        status: Exclude<MetricScoreStatus, "available">;
      } => metric.status !== "available",
    )
    .map((metric) => ({
      id: metric.id,
      label: metric.label,
      weight: metric.weight,
      status: metric.status,
      reason: metric.reason,
    }));

  return {
    status: hasEnoughData ? "scored" : "insufficient-data",
    score: normalizedScore,
    scoreLabel:
      normalizedScore === null ? null : getInvestmentScoreLabel(normalizedScore),
    earnedWeight,
    availableWeight,
    coverage,
    coveragePercent,
    confidence,
    confidenceLabel,
    isProvisional,
    asOfDate: asOfDate ?? null,
    positiveFactors,
    negativeFactors,
    missingMetrics,
    breakdown,
    limitation: SCORING_MODEL_LIMITATION,
    disclaimer: SCORING_INFORMATION_DISCLAIMER,
  };
}
