import { describe, expect, it } from "vitest";
import { calculateInvestmentMetrics } from "@/lib/finance/calculations";
import { normalizeSecCompanyFacts, type SecCompanyFactsPayload } from "@/lib/finance/xbrl-normalizer";
import { secCompanyFactsFixture } from "@/tests/fixtures/sec-companyfacts";
import { secMissingCompanyFactsFixture } from "@/tests/fixtures/sec-missing-companyfacts";

function normalizeFixture() {
  return normalizeSecCompanyFacts(
    secCompanyFactsFixture,
    "FIX",
    "0000123456",
    "2025-03-01T00:00:00.000Z",
  );
}

describe("SEC companyfacts normalization", () => {
  it("uses concept fallbacks and the latest valid filing for duplicate periods", () => {
    const financials = normalizeFixture();

    expect(financials.annual.map((period) => period.periodEnd)).toEqual([
      "2024-12-31",
      "2023-12-31",
    ]);
    expect(financials.annual[0].revenue.value).toBe(610_000_000);
    expect(financials.annual[0].revenue.period).toMatchObject({
      filed: "2025-02-20",
      form: "10-K/A",
      frame: "CY2024",
    });
    // The later comparative 10-K replaces the older duplicate for FY 2023.
    expect(financials.annual[1].revenue.value).toBe(505_000_000);
    expect(financials.annual[1].revenue.period?.filed).toBe("2025-02-10");
    expect(financials.annual[0].equity.value).toBe(550_000_000);
  });

  it("prefers a newer amended fact even when an older filing used a higher-priority tag", () => {
    const payload = structuredClone(secCompanyFactsFixture) as SecCompanyFactsPayload;
    payload.facts["us-gaap"].RevenueFromContractWithCustomerExcludingAssessedTax = {
      units: {
        USD: [{
          start: "2024-01-01",
          end: "2024-12-31",
          val: 999_000_000,
          accn: "older-preferred-tag",
          fy: 2024,
          fp: "FY",
          form: "10-K",
          filed: "2025-02-01",
          frame: "CY2024",
        }],
      },
    };

    const financials = normalizeSecCompanyFacts(payload, "FIX", "0000123456");
    expect(financials.annual[0].revenue.value).toBe(610_000_000);
    expect(financials.annual[0].revenue.period?.form).toBe("10-K/A");
  });

  it("keeps independent quarters separate from YTD values and derives missing quarters", () => {
    const financials = normalizeFixture();

    expect(financials.quarterly.map((period) => period.periodEnd)).toEqual([
      "2024-12-31",
      "2024-09-30",
      "2024-06-30",
      "2024-03-31",
    ]);
    expect(financials.quarterly.map((period) => period.revenue.value)).toEqual([
      220_000_000,
      160_000_000,
      135_000_000,
      100_000_000,
    ]);
    expect(financials.quarterly[1].revenue.value).not.toBe(390_000_000);
    expect(financials.quarterly[1].revenue.period).toMatchObject({
      start: "2024-07-01",
      end: "2024-09-30",
      filed: "2024-11-01",
      form: "10-Q",
    });
    expect(financials.quarterly[2].revenue.period).toMatchObject({
      filed: "2024-08-15",
      form: "10-Q/A",
    });
    expect(financials.quarterly[1].dilutedEps.value).toBeNull();
    expect(financials.warnings).toContain(
      "누적 공시만 제공된 일부 기간은 연속 누적값의 차이로 독립 분기값을 계산했습니다.",
    );
  });

  it("sums exactly four consecutive independent quarters without mixing annual fallbacks", () => {
    const financials = normalizeFixture();

    expect(financials.inputs.ttmRevenue).toBe(615_000_000);
    expect(financials.inputs.priorTtmRevenue).toBeNull();
    expect(financials.inputs.annualRevenue).toBe(610_000_000);
    expect(financials.inputs.priorAnnualRevenue).toBe(505_000_000);
    expect(financials.inputs.ttmOperatingIncome).toBe(123_000_000);
    expect(financials.inputs.ttmNetIncome).toBe(61_500_000);
    expect(financials.inputs.ttmDilutedEps).toBeNull();
    expect(financials.inputs.ttmDilutedShares).toBe(10_150_000);
    expect(financials.inputs.operatingCashFlow).toBe(92_250_000);
    expect(financials.inputs.capex).toBe(18_450_000);
  });

  it("selects the latest point-in-time balance sheet and preserves provenance", () => {
    const financials = normalizeFixture();

    expect(financials.latestPeriodEnd).toBe("2024-12-31");
    expect(financials.latestFiledAt).toBe("2025-02-20");
    expect(financials.inputs.assets).toBe(1_010_000_000);
    expect(financials.inputs.priorAssets).toBe(800_000_000);
    expect(financials.inputs.equity).toBe(550_000_000);
    expect(financials.inputs.priorEquity).toBe(400_000_000);
    expect(financials.annual[0].assets.period).toMatchObject({
      end: "2024-12-31",
      filed: "2025-02-20",
      form: "10-K/A",
    });
  });

  it("does not let a later standalone share-count date erase the common balance-sheet date", () => {
    const payload = structuredClone(secCompanyFactsFixture) as SecCompanyFactsPayload;
    payload.facts["us-gaap"].CommonStockSharesOutstanding.units.shares.push({
      end: "2025-01-31",
      val: 10_500_000,
      accn: "cover-date-share-count",
      fy: 2024,
      fp: "FY",
      form: "10-K/A",
      filed: "2025-02-20",
      frame: null,
    });

    const financials = normalizeSecCompanyFacts(payload, "FIX", "0000123456");
    expect(financials.latestPeriodEnd).toBe("2024-12-31");
    expect(financials.inputs.assets).toBe(1_010_000_000);
    expect(financials.inputs.equity).toBe(550_000_000);
    expect(financials.inputs.sharesOutstanding).toBe(10_400_000);
  });

  it("returns null for a non-consecutive TTM window and keeps annual growth inputs separate", () => {
    const payload = structuredClone(secCompanyFactsFixture) as SecCompanyFactsPayload;
    for (const concept of Object.values(payload.facts["us-gaap"])) {
      for (const [unit, facts] of Object.entries(concept.units)) {
        concept.units[unit] = facts.filter((fact) => fact.end !== "2024-06-30");
      }
    }

    const financials = normalizeSecCompanyFacts(payload, "FIX", "0000123456");
    const metrics = calculateInvestmentMetrics(financials.inputs);
    expect(financials.inputs.ttmRevenue).toBeNull();
    expect(financials.inputs.annualRevenue).toBe(610_000_000);
    expect(financials.inputs.priorAnnualRevenue).toBe(505_000_000);
    expect(metrics.revenueGrowth).toBeCloseTo(610_000_000 / 505_000_000 - 1, 8);
    expect(financials.warnings).toContain("최근 4개 연속 독립 분기를 확인할 수 없어 TTM 지표를 결측 처리했습니다.");
  });

  it("keeps monetary facts in one reporting currency", () => {
    const payload = structuredClone(secCompanyFactsFixture) as SecCompanyFactsPayload;
    const usdFacts = payload.facts["us-gaap"].NetIncomeLoss.units.USD;
    payload.facts["us-gaap"].NetIncomeLoss.units.EUR = usdFacts.map((fact) => ({ ...fact, val: fact.val * 10 }));

    const financials = normalizeSecCompanyFacts(payload, "FIX", "0000123456");
    expect(financials.currency).toBe("USD");
    expect(financials.inputs.ttmNetIncome).toBe(61_500_000);
  });

  it("returns null and an explicit reason instead of inventing missing values", () => {
    const financials = normalizeSecCompanyFacts(
      secMissingCompanyFactsFixture,
      "MISS",
      "0000999999",
      "2025-03-01T00:00:00.000Z",
    );

    expect(financials.annual).toHaveLength(1);
    expect(financials.annual[0].revenue.value).toBe(42);
    expect(financials.annual[0].netIncome).toEqual({
      value: null,
      unit: null,
      period: null,
      missingReason: "해당 연간 회계기간의 공시값을 확인할 수 없습니다.",
    });
    expect(financials.quarterly).toEqual([]);
    expect(financials.inputs.ttmNetIncome).toBeNull();
    expect(financials.inputs.equity).toBeNull();
    expect(financials.inputs.ttmNetIncome).not.toBe(0);
  });
});

describe("investment metric calculations from normalized SEC inputs", () => {
  it("combines an optional market price without changing the SEC-only inputs", () => {
    const normalized = normalizeFixture();
    const inputs = { ...normalized.inputs, price: 110 };
    const metrics = calculateInvestmentMetrics(inputs, new Date("2025-03-01T00:00:00Z"));

    expect(normalized.inputs.price).toBeNull();
    expect(metrics.eps).toBeCloseTo(61_500_000 / 10_150_000, 8);
    expect(metrics.bps).toBeCloseTo(550_000_000 / 10_400_000, 8);
    expect(metrics.per).toBeCloseTo(110 / (61_500_000 / 10_150_000), 8);
    expect(metrics.pbr).toBeCloseTo(110 / (550_000_000 / 10_400_000), 8);
    expect(metrics.roe).toBeCloseTo(61_500_000 / 475_000_000, 8);
    expect(metrics.roa).toBeCloseTo(61_500_000 / 905_000_000, 8);
    expect(metrics.fcf).toBe(73_800_000);
    expect(metrics.fcfMargin).toBeCloseTo(0.12, 8);
    expect(metrics.filingAgeDays).toBe(60);
  });

  it("does not calculate PER or PBR for non-positive denominators", () => {
    const normalized = normalizeFixture();
    const metrics = calculateInvestmentMetrics({
      ...normalized.inputs,
      price: 100,
      ttmNetIncome: -1,
      ttmDilutedEps: -1,
      equity: -1,
    });

    expect(metrics.eps).toBeLessThan(0);
    expect(metrics.bps).toBeLessThan(0);
    expect(metrics.per).toBeNull();
    expect(metrics.pbr).toBeNull();
    expect(metrics.debtToEquity).toBeNull();
  });
});
