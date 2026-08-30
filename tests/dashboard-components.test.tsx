// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ScoreCard } from "@/components/dashboard/score-card";
import { FinancialStatements } from "@/components/financials/financial-statements";
import type { FinancialPeriod, FinancialValue, Financials } from "@/lib/types";

const value = (amount: number | null, unit = "USD"): FinancialValue => ({
  value: amount,
  unit: amount === null ? null : unit,
  missingReason: amount === null ? "원천 값 없음" : null,
  period: amount === null ? null : {
    start: "2025-01-01",
    end: "2025-12-31",
    filed: "2026-02-01",
    form: "10-K",
    fiscalYear: 2025,
    fiscalPeriod: "FY",
    frame: "CY2025",
  },
});

const period: FinancialPeriod = {
  label: "2025",
  periodType: "annual",
  periodEnd: "2025-12-31",
  filedAt: "2026-02-01",
  form: "10-K",
  fiscalYear: 2025,
  fiscalPeriod: "FY",
  revenue: value(100_000_000),
  grossProfit: value(60_000_000),
  operatingIncome: value(25_000_000),
  netIncome: value(20_000_000),
  dilutedEps: value(5, "USD/shares"),
  basicEps: value(5.1, "USD/shares"),
  assets: value(200_000_000),
  currentAssets: value(80_000_000),
  liabilities: value(70_000_000),
  currentLiabilities: value(30_000_000),
  equity: value(130_000_000),
  cash: value(45_000_000),
  sharesOutstanding: value(20_000_000, "shares"),
  dilutedShares: value(21_000_000, "shares"),
  operatingCashFlow: value(30_000_000),
  capex: value(8_000_000),
  longTermDebt: value(20_000_000),
  interestExpense: value(2_000_000),
};

const financials: Financials = {
  symbol: "TEST",
  cik: "0000000001",
  entityName: "Fixture Corp",
  currency: "USD",
  latestFiledAt: "2026-02-01",
  latestPeriodEnd: "2025-12-31",
  annual: [period],
  quarterly: [],
  inputs: {
    price: null,
    ttmRevenue: 100_000_000,
    priorTtmRevenue: 90_000_000,
    annualRevenue: 100_000_000,
    priorAnnualRevenue: 90_000_000,
    ttmOperatingIncome: 25_000_000,
    ttmNetIncome: 20_000_000,
    priorTtmNetIncome: 17_000_000,
    annualNetIncome: 20_000_000,
    priorAnnualNetIncome: 17_000_000,
    ttmDilutedEps: 5,
    priorTtmDilutedEps: 4.4,
    annualDilutedEps: 5,
    priorAnnualDilutedEps: 4.4,
    ttmDilutedShares: 21_000_000,
    priorDilutedShares: 20_000_000,
    annualDilutedShares: 21_000_000,
    priorAnnualDilutedShares: 20_000_000,
    assets: 200_000_000,
    priorAssets: 180_000_000,
    currentAssets: 80_000_000,
    liabilities: 70_000_000,
    longTermDebt: 20_000_000,
    currentLiabilities: 30_000_000,
    equity: 130_000_000,
    priorEquity: 115_000_000,
    annualEquity: 130_000_000,
    priorAnnualEquity: 115_000_000,
    sharesOutstanding: 20_000_000,
    priorSharesOutstanding: 19_000_000,
    annualSharesOutstanding: 20_000_000,
    priorAnnualSharesOutstanding: 19_000_000,
    operatingCashFlow: 30_000_000,
    capex: 8_000_000,
    interestExpense: 2_000_000,
    latestPeriodEnd: "2025-12-31",
  },
  metrics: {
    eps: 5,
    bps: 6.5,
    per: null,
    pbr: null,
    roe: 0.16,
    roa: 0.1,
    debtToEquity: 0.54,
    currentRatio: 2.67,
    interestCoverage: 12.5,
    fcf: 22_000_000,
    fcfMargin: 0.22,
    revenueGrowth: 0.11,
    epsGrowth: 0.14,
    bpsGrowth: 0.08,
    dilutionRate: 0.05,
    filingAgeDays: 60,
  },
  warnings: [],
  fetchedAt: "2026-02-01T00:00:00.000Z",
};

describe("dashboard components", () => {
  it("renders score confidence, factors, coverage, and information notice", () => {
    const scoreData = {
      score: 58,
      label: "중립",
      confidence: "낮음",
      provisional: true,
      coverage: 0.55,
      asOfDate: "2026-02-01",
      positives: ["ROE 12/12점"],
      negatives: ["희석률 0/3점"],
      missing: ["PBR"],
    };
    render(createElement(ScoreCard, { data: scoreData }));
    expect(screen.getByText("58점")).toBeInTheDocument();
    expect(screen.getByText(/잠정 점수/)).toBeInTheDocument();
    expect(screen.getByText(/커버리지 55%/)).toBeInTheDocument();
    expect(screen.getByText(/투자 권유가 아닌 정보 제공용/)).toBeInTheDocument();
  });

  it("renders an accessible financial statement table from fixture data", () => {
    render(createElement(FinancialStatements, { financials }));
    expect(screen.getByRole("table", { name: /손익계산서/ })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "매출" })).toBeInTheDocument();
    expect(screen.getByText("2025")).toBeInTheDocument();
  });
});
