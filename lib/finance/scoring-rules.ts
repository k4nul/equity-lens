export const SCORING_CATEGORIES = {
  profitability: { label: "수익성", weight: 30 },
  valuation: { label: "밸류에이션", weight: 25 },
  financialSafety: { label: "재무안전성", weight: 20 },
  growthAndCash: { label: "성장성과 현금창출", weight: 20 },
  shareholderAndData: { label: "주주가치와 데이터 신뢰도", weight: 5 },
} as const;

export type ScoringCategoryId = keyof typeof SCORING_CATEGORIES;

export const SCORING_RULE_IDS = [
  "roe",
  "roa",
  "epsPositive",
  "epsGrowth",
  "per",
  "pbr",
  "debtToEquity",
  "currentRatio",
  "interestCoverage",
  "revenueGrowth",
  "fcfMargin",
  "bpsGrowth",
  "dilutionRate",
  "filingAgeDays",
] as const;

export type ScoringRuleId = (typeof SCORING_RULE_IDS)[number];

export type ScoringMetricKey =
  | "roe"
  | "roa"
  | "eps"
  | "epsGrowth"
  | "per"
  | "pbr"
  | "debtToEquity"
  | "currentRatio"
  | "interestCoverage"
  | "revenueGrowth"
  | "fcfMargin"
  | "bpsGrowth"
  | "dilutionRate"
  | "filingAgeDays";

export type ScoreBand = {
  min?: number;
  minInclusive?: boolean;
  max?: number;
  maxInclusive?: boolean;
  points: number;
  label: string;
};

export type ScoringRule = {
  id: ScoringRuleId;
  category: ScoringCategoryId;
  metric: ScoringMetricKey;
  label: string;
  weight: number;
  unit: "ratio" | "multiple" | "currency-per-share" | "days";
  bands: readonly ScoreBand[];
};

/**
 * 비율 입력은 소수 단위다. 예: 20%는 0.2, 5%는 0.05.
 * 모든 구간은 경계의 포함 여부를 명시해 평가 순서에 의존하지 않는다.
 */
export const SCORING_RULES: readonly ScoringRule[] = [
  {
    id: "roe",
    category: "profitability",
    metric: "roe",
    label: "ROE",
    weight: 12,
    unit: "ratio",
    bands: [
      { min: 0.2, minInclusive: true, points: 12, label: "20% 이상" },
      { min: 0.15, minInclusive: true, max: 0.2, maxInclusive: false, points: 10, label: "15% 이상 20% 미만" },
      { min: 0.1, minInclusive: true, max: 0.15, maxInclusive: false, points: 8, label: "10% 이상 15% 미만" },
      { min: 0.05, minInclusive: true, max: 0.1, maxInclusive: false, points: 5, label: "5% 이상 10% 미만" },
      { min: 0, minInclusive: true, max: 0.05, maxInclusive: false, points: 2, label: "0% 이상 5% 미만" },
      { max: 0, maxInclusive: false, points: 0, label: "0% 미만" },
    ],
  },
  {
    id: "roa",
    category: "profitability",
    metric: "roa",
    label: "ROA",
    weight: 8,
    unit: "ratio",
    bands: [
      { min: 0.1, minInclusive: true, points: 8, label: "10% 이상" },
      { min: 0.07, minInclusive: true, max: 0.1, maxInclusive: false, points: 7, label: "7% 이상 10% 미만" },
      { min: 0.04, minInclusive: true, max: 0.07, maxInclusive: false, points: 5, label: "4% 이상 7% 미만" },
      { min: 0.01, minInclusive: true, max: 0.04, maxInclusive: false, points: 3, label: "1% 이상 4% 미만" },
      { min: 0, minInclusive: true, max: 0.01, maxInclusive: false, points: 1, label: "0% 이상 1% 미만" },
      { max: 0, maxInclusive: false, points: 0, label: "0% 미만" },
    ],
  },
  {
    id: "epsPositive",
    category: "profitability",
    metric: "eps",
    label: "TTM EPS 수준",
    weight: 4,
    unit: "currency-per-share",
    bands: [
      { min: 0, minInclusive: false, points: 4, label: "TTM EPS 양수" },
      { max: 0, maxInclusive: true, points: 0, label: "TTM EPS 0 이하" },
    ],
  },
  {
    id: "epsGrowth",
    category: "profitability",
    metric: "epsGrowth",
    label: "EPS 성장률",
    weight: 6,
    unit: "ratio",
    bands: [
      { min: 0.2, minInclusive: true, points: 6, label: "20% 이상" },
      { min: 0.1, minInclusive: true, max: 0.2, maxInclusive: false, points: 5, label: "10% 이상 20% 미만" },
      { min: 0, minInclusive: true, max: 0.1, maxInclusive: false, points: 3, label: "0% 이상 10% 미만" },
      { min: -0.1, minInclusive: true, max: 0, maxInclusive: false, points: 1, label: "-10% 이상 0% 미만" },
      { max: -0.1, maxInclusive: false, points: 0, label: "-10% 미만" },
    ],
  },
  {
    id: "per",
    category: "valuation",
    metric: "per",
    label: "PER",
    weight: 15,
    unit: "multiple",
    bands: [
      { min: 8, minInclusive: true, max: 20, maxInclusive: true, points: 15, label: "8배 이상 20배 이하" },
      { min: 5, minInclusive: true, max: 8, maxInclusive: false, points: 11, label: "5배 이상 8배 미만" },
      { min: 20, minInclusive: false, max: 30, maxInclusive: true, points: 11, label: "20배 초과 30배 이하" },
      { min: 0, minInclusive: false, max: 5, maxInclusive: false, points: 6, label: "0배 초과 5배 미만" },
      { min: 30, minInclusive: false, max: 40, maxInclusive: true, points: 6, label: "30배 초과 40배 이하" },
      { min: 40, minInclusive: false, max: 60, maxInclusive: true, points: 3, label: "40배 초과 60배 이하" },
      { min: 60, minInclusive: false, points: 1, label: "60배 초과" },
    ],
  },
  {
    id: "pbr",
    category: "valuation",
    metric: "pbr",
    label: "PBR",
    weight: 10,
    unit: "multiple",
    bands: [
      { min: 0, minInclusive: false, max: 1.5, maxInclusive: true, points: 10, label: "0배 초과 1.5배 이하" },
      { min: 1.5, minInclusive: false, max: 3, maxInclusive: true, points: 8, label: "1.5배 초과 3배 이하" },
      { min: 3, minInclusive: false, max: 5, maxInclusive: true, points: 5, label: "3배 초과 5배 이하" },
      { min: 5, minInclusive: false, max: 10, maxInclusive: true, points: 2, label: "5배 초과 10배 이하" },
      { min: 10, minInclusive: false, points: 0, label: "10배 초과" },
    ],
  },
  {
    id: "debtToEquity",
    category: "financialSafety",
    metric: "debtToEquity",
    label: "부채비율",
    weight: 8,
    unit: "ratio",
    bands: [
      { min: 0, minInclusive: true, max: 0.3, maxInclusive: false, points: 8, label: "0 이상 0.3 미만" },
      { min: 0.3, minInclusive: true, max: 0.7, maxInclusive: false, points: 7, label: "0.3 이상 0.7 미만" },
      { min: 0.7, minInclusive: true, max: 1.5, maxInclusive: false, points: 5, label: "0.7 이상 1.5 미만" },
      { min: 1.5, minInclusive: true, max: 2.5, maxInclusive: false, points: 2, label: "1.5 이상 2.5 미만" },
      { min: 2.5, minInclusive: true, points: 0, label: "2.5 이상" },
    ],
  },
  {
    id: "currentRatio",
    category: "financialSafety",
    metric: "currentRatio",
    label: "유동비율",
    weight: 6,
    unit: "ratio",
    bands: [
      { min: 1.5, minInclusive: true, max: 3, maxInclusive: true, points: 6, label: "1.5 이상 3 이하" },
      { min: 1, minInclusive: true, max: 1.5, maxInclusive: false, points: 4, label: "1 이상 1.5 미만" },
      { min: 3, minInclusive: false, max: 5, maxInclusive: true, points: 4, label: "3 초과 5 이하" },
      { min: 0.7, minInclusive: true, max: 1, maxInclusive: false, points: 2, label: "0.7 이상 1 미만" },
      { max: 0.7, maxInclusive: false, points: 1, label: "0.7 미만" },
      { min: 5, minInclusive: false, points: 1, label: "5 초과" },
    ],
  },
  {
    id: "interestCoverage",
    category: "financialSafety",
    metric: "interestCoverage",
    label: "이자보상배율",
    weight: 6,
    unit: "multiple",
    bands: [
      { min: 8, minInclusive: true, points: 6, label: "8배 이상" },
      { min: 4, minInclusive: true, max: 8, maxInclusive: false, points: 5, label: "4배 이상 8배 미만" },
      { min: 2, minInclusive: true, max: 4, maxInclusive: false, points: 3, label: "2배 이상 4배 미만" },
      { min: 1, minInclusive: true, max: 2, maxInclusive: false, points: 1, label: "1배 이상 2배 미만" },
      { max: 1, maxInclusive: false, points: 0, label: "1배 미만" },
    ],
  },
  {
    id: "revenueGrowth",
    category: "growthAndCash",
    metric: "revenueGrowth",
    label: "매출 성장률",
    weight: 7,
    unit: "ratio",
    bands: [
      { min: 0.2, minInclusive: true, points: 7, label: "20% 이상" },
      { min: 0.1, minInclusive: true, max: 0.2, maxInclusive: false, points: 6, label: "10% 이상 20% 미만" },
      { min: 0.03, minInclusive: true, max: 0.1, maxInclusive: false, points: 4, label: "3% 이상 10% 미만" },
      { min: 0, minInclusive: true, max: 0.03, maxInclusive: false, points: 2, label: "0% 이상 3% 미만" },
      { max: 0, maxInclusive: false, points: 0, label: "0% 미만" },
    ],
  },
  {
    id: "fcfMargin",
    category: "growthAndCash",
    metric: "fcfMargin",
    label: "FCF 마진",
    weight: 8,
    unit: "ratio",
    bands: [
      { min: 0.2, minInclusive: true, points: 8, label: "20% 이상" },
      { min: 0.1, minInclusive: true, max: 0.2, maxInclusive: false, points: 6, label: "10% 이상 20% 미만" },
      { min: 0.05, minInclusive: true, max: 0.1, maxInclusive: false, points: 4, label: "5% 이상 10% 미만" },
      { min: 0, minInclusive: true, max: 0.05, maxInclusive: false, points: 2, label: "0% 이상 5% 미만" },
      { max: 0, maxInclusive: false, points: 0, label: "0% 미만" },
    ],
  },
  {
    id: "bpsGrowth",
    category: "growthAndCash",
    metric: "bpsGrowth",
    label: "BPS 성장률",
    weight: 5,
    unit: "ratio",
    bands: [
      { min: 0.15, minInclusive: true, points: 5, label: "15% 이상" },
      { min: 0.05, minInclusive: true, max: 0.15, maxInclusive: false, points: 4, label: "5% 이상 15% 미만" },
      { min: 0, minInclusive: true, max: 0.05, maxInclusive: false, points: 2, label: "0% 이상 5% 미만" },
      { max: 0, maxInclusive: false, points: 0, label: "0% 미만" },
    ],
  },
  {
    id: "dilutionRate",
    category: "shareholderAndData",
    metric: "dilutionRate",
    label: "주식 희석률",
    weight: 3,
    unit: "ratio",
    bands: [
      { max: 0, maxInclusive: true, points: 3, label: "0% 이하" },
      { min: 0, minInclusive: false, max: 0.02, maxInclusive: true, points: 2, label: "0% 초과 2% 이하" },
      { min: 0.02, minInclusive: false, max: 0.05, maxInclusive: true, points: 1, label: "2% 초과 5% 이하" },
      { min: 0.05, minInclusive: false, points: 0, label: "5% 초과" },
    ],
  },
  {
    id: "filingAgeDays",
    category: "shareholderAndData",
    metric: "filingAgeDays",
    label: "공시 최신성",
    weight: 2,
    unit: "days",
    bands: [
      { min: 0, minInclusive: true, max: 120, maxInclusive: true, points: 2, label: "120일 이하" },
      { min: 120, minInclusive: false, max: 220, maxInclusive: true, points: 1, label: "121~220일" },
      { min: 220, minInclusive: false, points: 0, label: "220일 초과" },
    ],
  },
];

export const TOTAL_SCORING_WEIGHT = 100;

export const COVERAGE_THRESHOLDS = {
  high: 0.8,
  medium: 0.6,
  minimumForScore: 0.5,
} as const;

export const SCORE_LABEL_THRESHOLDS = [
  { min: 80, label: "매우 우수" },
  { min: 65, label: "우수" },
  { min: 50, label: "중립" },
  { min: 35, label: "주의" },
  { min: 0, label: "취약" },
] as const;
