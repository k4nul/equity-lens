import { describe, expect, it } from "vitest";

import {
  calculateInvestmentScore,
  evaluateMetricScore,
  getInvestmentScoreLabel,
  type ScoringInput,
} from "../lib/finance/scoring";
import {
  SCORING_CATEGORIES,
  SCORING_RULES,
  TOTAL_SCORING_WEIGHT,
  type ScoringRuleId,
} from "../lib/finance/scoring-rules";
import {
  HEALTHY_COMPANY_SCORING_FIXTURE,
  LOSS_AND_HIGH_DEBT_SCORING_FIXTURE,
  makeScoringInput,
} from "./fixtures/scoring-fixtures";

type BoundaryCase = {
  name: string;
  ruleId: ScoringRuleId;
  values: Partial<ScoringInput>;
  expected: number;
};

const boundaryCases: BoundaryCase[] = [
  { name: "ROE 20%", ruleId: "roe", values: { roe: 0.2 }, expected: 12 },
  { name: "ROE just below 20%", ruleId: "roe", values: { roe: 0.199999 }, expected: 10 },
  { name: "ROE 15%", ruleId: "roe", values: { roe: 0.15 }, expected: 10 },
  { name: "ROE just below 15%", ruleId: "roe", values: { roe: 0.149999 }, expected: 8 },
  { name: "ROE 10%", ruleId: "roe", values: { roe: 0.1 }, expected: 8 },
  { name: "ROE just below 10%", ruleId: "roe", values: { roe: 0.099999 }, expected: 5 },
  { name: "ROE 5%", ruleId: "roe", values: { roe: 0.05 }, expected: 5 },
  { name: "ROE just below 5%", ruleId: "roe", values: { roe: 0.049999 }, expected: 2 },
  { name: "ROE zero", ruleId: "roe", values: { roe: 0 }, expected: 2 },
  { name: "ROE negative", ruleId: "roe", values: { roe: -0.000001 }, expected: 0 },

  { name: "ROA 10%", ruleId: "roa", values: { roa: 0.1 }, expected: 8 },
  { name: "ROA just below 10%", ruleId: "roa", values: { roa: 0.099999 }, expected: 7 },
  { name: "ROA 7%", ruleId: "roa", values: { roa: 0.07 }, expected: 7 },
  { name: "ROA just below 7%", ruleId: "roa", values: { roa: 0.069999 }, expected: 5 },
  { name: "ROA 4%", ruleId: "roa", values: { roa: 0.04 }, expected: 5 },
  { name: "ROA just below 4%", ruleId: "roa", values: { roa: 0.039999 }, expected: 3 },
  { name: "ROA 1%", ruleId: "roa", values: { roa: 0.01 }, expected: 3 },
  { name: "ROA just below 1%", ruleId: "roa", values: { roa: 0.009999 }, expected: 1 },
  { name: "ROA zero", ruleId: "roa", values: { roa: 0 }, expected: 1 },
  { name: "ROA negative", ruleId: "roa", values: { roa: -0.000001 }, expected: 0 },

  { name: "EPS positive", ruleId: "epsPositive", values: { eps: 0.000001 }, expected: 4 },
  { name: "EPS zero", ruleId: "epsPositive", values: { eps: 0 }, expected: 0 },
  { name: "EPS negative", ruleId: "epsPositive", values: { eps: -0.000001 }, expected: 0 },

  { name: "EPS growth 20%", ruleId: "epsGrowth", values: { epsGrowth: 0.2 }, expected: 6 },
  { name: "EPS growth just below 20%", ruleId: "epsGrowth", values: { epsGrowth: 0.199999 }, expected: 5 },
  { name: "EPS growth 10%", ruleId: "epsGrowth", values: { epsGrowth: 0.1 }, expected: 5 },
  { name: "EPS growth just below 10%", ruleId: "epsGrowth", values: { epsGrowth: 0.099999 }, expected: 3 },
  { name: "EPS growth zero", ruleId: "epsGrowth", values: { epsGrowth: 0 }, expected: 3 },
  { name: "EPS growth just below zero", ruleId: "epsGrowth", values: { epsGrowth: -0.000001 }, expected: 1 },
  { name: "EPS growth -10%", ruleId: "epsGrowth", values: { epsGrowth: -0.1 }, expected: 1 },
  { name: "EPS growth below -10%", ruleId: "epsGrowth", values: { epsGrowth: -0.100001 }, expected: 0 },

  { name: "PER just above zero", ruleId: "per", values: { eps: 1, per: 0.000001 }, expected: 6 },
  { name: "PER just below 5", ruleId: "per", values: { eps: 1, per: 4.999999 }, expected: 6 },
  { name: "PER 5", ruleId: "per", values: { eps: 1, per: 5 }, expected: 11 },
  { name: "PER just below 8", ruleId: "per", values: { eps: 1, per: 7.999999 }, expected: 11 },
  { name: "PER 8", ruleId: "per", values: { eps: 1, per: 8 }, expected: 15 },
  { name: "PER 20", ruleId: "per", values: { eps: 1, per: 20 }, expected: 15 },
  { name: "PER just above 20", ruleId: "per", values: { eps: 1, per: 20.000001 }, expected: 11 },
  { name: "PER 30", ruleId: "per", values: { eps: 1, per: 30 }, expected: 11 },
  { name: "PER just above 30", ruleId: "per", values: { eps: 1, per: 30.000001 }, expected: 6 },
  { name: "PER 40", ruleId: "per", values: { eps: 1, per: 40 }, expected: 6 },
  { name: "PER just above 40", ruleId: "per", values: { eps: 1, per: 40.000001 }, expected: 3 },
  { name: "PER 60", ruleId: "per", values: { eps: 1, per: 60 }, expected: 3 },
  { name: "PER above 60", ruleId: "per", values: { eps: 1, per: 60.000001 }, expected: 1 },

  { name: "PBR just above zero", ruleId: "pbr", values: { bps: 1, pbr: 0.000001 }, expected: 10 },
  { name: "PBR 1.5", ruleId: "pbr", values: { bps: 1, pbr: 1.5 }, expected: 10 },
  { name: "PBR just above 1.5", ruleId: "pbr", values: { bps: 1, pbr: 1.500001 }, expected: 8 },
  { name: "PBR 3", ruleId: "pbr", values: { bps: 1, pbr: 3 }, expected: 8 },
  { name: "PBR just above 3", ruleId: "pbr", values: { bps: 1, pbr: 3.000001 }, expected: 5 },
  { name: "PBR 5", ruleId: "pbr", values: { bps: 1, pbr: 5 }, expected: 5 },
  { name: "PBR just above 5", ruleId: "pbr", values: { bps: 1, pbr: 5.000001 }, expected: 2 },
  { name: "PBR 10", ruleId: "pbr", values: { bps: 1, pbr: 10 }, expected: 2 },
  { name: "PBR above 10", ruleId: "pbr", values: { bps: 1, pbr: 10.000001 }, expected: 0 },

  { name: "debt ratio below 0.3", ruleId: "debtToEquity", values: { debtToEquity: 0.299999 }, expected: 8 },
  { name: "debt ratio 0.3", ruleId: "debtToEquity", values: { debtToEquity: 0.3 }, expected: 7 },
  { name: "debt ratio 0.7", ruleId: "debtToEquity", values: { debtToEquity: 0.7 }, expected: 5 },
  { name: "debt ratio 1.5", ruleId: "debtToEquity", values: { debtToEquity: 1.5 }, expected: 2 },
  { name: "debt ratio 2.5", ruleId: "debtToEquity", values: { debtToEquity: 2.5 }, expected: 0 },

  { name: "current ratio below 0.7", ruleId: "currentRatio", values: { currentRatio: 0.699999 }, expected: 1 },
  { name: "current ratio 0.7", ruleId: "currentRatio", values: { currentRatio: 0.7 }, expected: 2 },
  { name: "current ratio 1", ruleId: "currentRatio", values: { currentRatio: 1 }, expected: 4 },
  { name: "current ratio 1.5", ruleId: "currentRatio", values: { currentRatio: 1.5 }, expected: 6 },
  { name: "current ratio 3", ruleId: "currentRatio", values: { currentRatio: 3 }, expected: 6 },
  { name: "current ratio above 3", ruleId: "currentRatio", values: { currentRatio: 3.000001 }, expected: 4 },
  { name: "current ratio 5", ruleId: "currentRatio", values: { currentRatio: 5 }, expected: 4 },
  { name: "current ratio above 5", ruleId: "currentRatio", values: { currentRatio: 5.000001 }, expected: 1 },

  { name: "interest coverage below 1", ruleId: "interestCoverage", values: { interestCoverage: 0.999999 }, expected: 0 },
  { name: "interest coverage 1", ruleId: "interestCoverage", values: { interestCoverage: 1 }, expected: 1 },
  { name: "interest coverage 2", ruleId: "interestCoverage", values: { interestCoverage: 2 }, expected: 3 },
  { name: "interest coverage 4", ruleId: "interestCoverage", values: { interestCoverage: 4 }, expected: 5 },
  { name: "interest coverage 8", ruleId: "interestCoverage", values: { interestCoverage: 8 }, expected: 6 },

  { name: "revenue growth below zero", ruleId: "revenueGrowth", values: { revenueGrowth: -0.000001 }, expected: 0 },
  { name: "revenue growth zero", ruleId: "revenueGrowth", values: { revenueGrowth: 0 }, expected: 2 },
  { name: "revenue growth 3%", ruleId: "revenueGrowth", values: { revenueGrowth: 0.03 }, expected: 4 },
  { name: "revenue growth 10%", ruleId: "revenueGrowth", values: { revenueGrowth: 0.1 }, expected: 6 },
  { name: "revenue growth 20%", ruleId: "revenueGrowth", values: { revenueGrowth: 0.2 }, expected: 7 },

  { name: "FCF margin below zero", ruleId: "fcfMargin", values: { fcfMargin: -0.000001 }, expected: 0 },
  { name: "FCF margin zero", ruleId: "fcfMargin", values: { fcfMargin: 0 }, expected: 2 },
  { name: "FCF margin 5%", ruleId: "fcfMargin", values: { fcfMargin: 0.05 }, expected: 4 },
  { name: "FCF margin 10%", ruleId: "fcfMargin", values: { fcfMargin: 0.1 }, expected: 6 },
  { name: "FCF margin 20%", ruleId: "fcfMargin", values: { fcfMargin: 0.2 }, expected: 8 },

  { name: "BPS growth below zero", ruleId: "bpsGrowth", values: { bpsGrowth: -0.000001 }, expected: 0 },
  { name: "BPS growth zero", ruleId: "bpsGrowth", values: { bpsGrowth: 0 }, expected: 2 },
  { name: "BPS growth 5%", ruleId: "bpsGrowth", values: { bpsGrowth: 0.05 }, expected: 4 },
  { name: "BPS growth 15%", ruleId: "bpsGrowth", values: { bpsGrowth: 0.15 }, expected: 5 },

  { name: "dilution zero", ruleId: "dilutionRate", values: { dilutionRate: 0 }, expected: 3 },
  { name: "dilution 2%", ruleId: "dilutionRate", values: { dilutionRate: 0.02 }, expected: 2 },
  { name: "dilution above 2%", ruleId: "dilutionRate", values: { dilutionRate: 0.020001 }, expected: 1 },
  { name: "dilution 5%", ruleId: "dilutionRate", values: { dilutionRate: 0.05 }, expected: 1 },
  { name: "dilution above 5%", ruleId: "dilutionRate", values: { dilutionRate: 0.050001 }, expected: 0 },

  { name: "filing age 120 days", ruleId: "filingAgeDays", values: { filingAgeDays: 120 }, expected: 2 },
  { name: "filing age 121 days", ruleId: "filingAgeDays", values: { filingAgeDays: 121 }, expected: 1 },
  { name: "filing age 220 days", ruleId: "filingAgeDays", values: { filingAgeDays: 220 }, expected: 1 },
  { name: "filing age 221 days", ruleId: "filingAgeDays", values: { filingAgeDays: 221 }, expected: 0 },
];

describe("scoring rule configuration", () => {
  it("keeps category and metric weights at 100", () => {
    const categoryWeight = Object.values(SCORING_CATEGORIES).reduce(
      (total, category) => total + category.weight,
      0,
    );
    const metricWeight = SCORING_RULES.reduce(
      (total, rule) => total + rule.weight,
      0,
    );

    expect(categoryWeight).toBe(TOTAL_SCORING_WEIGHT);
    expect(metricWeight).toBe(TOTAL_SCORING_WEIGHT);
  });

  it.each(boundaryCases)("scores $name at the documented boundary", ({ ruleId, values, expected }: BoundaryCase) => {
    const result = evaluateMetricScore(ruleId, makeScoringInput(values));

    expect(result.status).toBe("available");
    expect(result.earnedWeight).toBe(expected);
  });

  it("awards full interest coverage points for the debt-free special case", () => {
    const result = evaluateMetricScore(
      "interestCoverage",
      makeScoringInput({ debtAndInterestFreeWithPositiveOperatingIncome: true }),
    );

    expect(result.status).toBe("available");
    expect(result.earnedWeight).toBe(6);
  });

  it("scores negative equity at zero instead of treating it as low debt", () => {
    const inferred = evaluateMetricScore(
      "debtToEquity",
      makeScoringInput({ debtToEquity: -1 }),
    );
    const explicit = evaluateMetricScore(
      "debtToEquity",
      makeScoringInput({ negativeEquity: true }),
    );

    expect(inferred.earnedWeight).toBe(0);
    expect(inferred.availableWeight).toBe(8);
    expect(explicit.earnedWeight).toBe(0);
    expect(explicit.availableWeight).toBe(8);
  });
});

describe("valuation exclusions", () => {
  it("excludes PER from coverage when EPS is zero or negative", () => {
    for (const eps of [0, -1]) {
      const result = evaluateMetricScore(
        "per",
        makeScoringInput({ eps, per: 10 }),
      );

      expect(result.status).toBe("not-meaningful");
      expect(result.earnedWeight).toBeNull();
      expect(result.availableWeight).toBe(0);
    }
  });

  it("excludes PBR from coverage when BPS is zero or negative", () => {
    for (const bps of [0, -1]) {
      const result = evaluateMetricScore(
        "pbr",
        makeScoringInput({ bps, pbr: 1 }),
      );

      expect(result.status).toBe("not-meaningful");
      expect(result.earnedWeight).toBeNull();
      expect(result.availableWeight).toBe(0);
    }
  });

  it("does not turn missing or non-finite values into zero points", () => {
    const missing = evaluateMetricScore("roe", makeScoringInput());
    const nonFinite = evaluateMetricScore(
      "roe",
      makeScoringInput({ roe: Number.NaN }),
    );

    expect(missing.status).toBe("missing");
    expect(missing.availableWeight).toBe(0);
    expect(nonFinite.status).toBe("missing");
    expect(nonFinite.availableWeight).toBe(0);
  });
});

describe("coverage and normalization", () => {
  it.each([
    [0, "취약"],
    [34, "취약"],
    [35, "주의"],
    [49, "주의"],
    [50, "중립"],
    [64, "중립"],
    [65, "우수"],
    [79, "우수"],
    [80, "매우 우수"],
    [100, "매우 우수"],
  ] as const)("labels score %i as %s", (score, expected) => {
    expect(getInvestmentScoreLabel(score)).toBe(expected);
  });

  it("normalizes earned points only over available weight", () => {
    const result = calculateInvestmentScore(
      makeScoringInput({
        roe: 0.2,
        roa: 0.1,
        eps: 1,
        epsGrowth: 0.2,
        per: 60,
        bps: 1,
        pbr: 1.5,
      }),
      "2026-08-30",
    );

    expect(result.availableWeight).toBe(55);
    expect(result.earnedWeight).toBe(43);
    expect(result.score).toBe(78);
    expect(result.coverage).toBe(0.55);
    expect(result.confidence).toBe("low");
    expect(result.isProvisional).toBe(true);
  });

  it("returns data-insufficient instead of a number below 50% coverage", () => {
    const result = calculateInvestmentScore(
      makeScoringInput({ roe: 0.2, roa: 0.1, eps: 1, epsGrowth: 0.2 }),
      "2026-08-30",
    );

    expect(result.availableWeight).toBe(30);
    expect(result.coverage).toBe(0.3);
    expect(result.status).toBe("insufficient-data");
    expect(result.score).toBeNull();
    expect(result.scoreLabel).toBeNull();
    expect(result.confidenceLabel).toBe("평가 데이터 부족");
  });

  type ConfidenceCase = {
    label: string;
    input: Partial<ScoringInput>;
    coverage: number;
    confidence: "high" | "medium" | "low" | "insufficient";
    provisional: boolean;
  };

  const confidenceCases: ConfidenceCase[] = [
    {
      label: "high at 80%",
      input: { per: null, bpsGrowth: null },
      coverage: 0.8,
      confidence: "high",
      provisional: false,
    },
    {
      label: "medium at 60%",
      input: { per: null, pbr: null, roe: null, dilutionRate: null },
      coverage: 0.6,
      confidence: "medium",
      provisional: false,
    },
    {
      label: "low at 50%",
      input: {
        per: null,
        pbr: null,
        debtToEquity: null,
        currentRatio: null,
        interestCoverage: null,
        bpsGrowth: null,
      },
      coverage: 0.5,
      confidence: "low",
      provisional: true,
    },
    {
      label: "insufficient below 50%",
      input: { roe: null, roa: null, eps: null, epsGrowth: null, per: null, pbr: null },
      coverage: 0.45,
      confidence: "insufficient",
      provisional: false,
    },
  ];

  it.each(confidenceCases)("classifies confidence as $label", ({ input, coverage, confidence, provisional }: ConfidenceCase) => {
    const result = calculateInvestmentScore({
      ...HEALTHY_COMPANY_SCORING_FIXTURE,
      ...input,
    });

    expect(result.coverage).toBe(coverage);
    expect(result.confidence).toBe(confidence);
    expect(result.isProvisional).toBe(provisional);
  });
});

describe("representative companies and result metadata", () => {
  it("scores the healthy-company fixture at the maximum", () => {
    const result = calculateInvestmentScore(
      HEALTHY_COMPANY_SCORING_FIXTURE,
      "2026-08-30",
    );

    expect(result.score).toBe(100);
    expect(result.scoreLabel).toBe("매우 우수");
    expect(result.coveragePercent).toBe(100);
    expect(result.confidenceLabel).toBe("높음");
    expect(result.positiveFactors).toHaveLength(3);
    expect(result.negativeFactors).toHaveLength(0);
    expect(result.missingMetrics).toHaveLength(0);
    expect(result.asOfDate).toBe("2026-08-30");
    expect(result.limitation).toContain("범용 정량 모델");
    expect(result.disclaimer).toContain("정보 제공용");
  });

  it("scores the loss and high-debt fixture without penalizing excluded valuation weights", () => {
    const result = calculateInvestmentScore(
      LOSS_AND_HIGH_DEBT_SCORING_FIXTURE,
      "2026-08-30",
    );

    expect(result.availableWeight).toBe(75);
    expect(result.earnedWeight).toBe(1);
    expect(result.score).toBe(1);
    expect(result.scoreLabel).toBe("취약");
    expect(result.missingMetrics.map((metric) => metric.id)).toEqual(["per", "pbr"]);
    expect(result.negativeFactors).toHaveLength(3);
  });

  it("is deterministic and does not invent an omitted basis date", () => {
    const first = calculateInvestmentScore(HEALTHY_COMPANY_SCORING_FIXTURE);
    const second = calculateInvestmentScore(HEALTHY_COMPANY_SCORING_FIXTURE);

    expect(first).toEqual(second);
    expect(first.asOfDate).toBeNull();
  });

  it.each([
    HEALTHY_COMPANY_SCORING_FIXTURE,
    LOSS_AND_HIGH_DEBT_SCORING_FIXTURE,
    makeScoringInput({
      roe: 1_000_000,
      roa: -1_000_000,
      eps: 1,
      bps: 1,
      epsGrowth: 1_000_000,
      per: 1_000_000,
      pbr: 1_000_000,
      debtToEquity: 1_000_000,
      currentRatio: 1_000_000,
      interestCoverage: -1_000_000,
      revenueGrowth: -1_000_000,
      fcfMargin: 1_000_000,
      bpsGrowth: -1_000_000,
      dilutionRate: 1_000_000,
      filingAgeDays: 1_000_000,
    }),
  ])("keeps every numeric result in the 0 to 100 range", (fixture: ScoringInput) => {
    const result = calculateInvestmentScore(fixture);

    if (result.score !== null) {
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    }
  });
});
