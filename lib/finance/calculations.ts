import type { FinancialMetricInputs, InvestmentMetrics } from "@/lib/types";

const DAY_IN_MS = 24 * 60 * 60 * 1_000;

function finite(value: number | null) {
  return value !== null && Number.isFinite(value) ? value : null;
}

function divide(numerator: number | null, denominator: number | null) {
  const validNumerator = finite(numerator);
  const validDenominator = finite(denominator);
  if (validNumerator === null || validDenominator === null || validDenominator <= 0) {
    return null;
  }
  return validNumerator / validDenominator;
}

function average(current: number | null, prior: number | null) {
  const validCurrent = finite(current);
  const validPrior = finite(prior);
  if (validCurrent === null || validPrior === null) return null;
  const result = (validCurrent + validPrior) / 2;
  return result > 0 ? result : null;
}

function growth(current: number | null, prior: number | null) {
  const validCurrent = finite(current);
  const validPrior = finite(prior);
  if (validCurrent === null || validPrior === null || validPrior <= 0) return null;
  return (validCurrent - validPrior) / validPrior;
}

function filingAge(periodEnd: string | null, asOf: Date) {
  if (!periodEnd) return null;
  const endedAt = Date.parse(`${periodEnd}T00:00:00Z`);
  if (!Number.isFinite(endedAt) || !Number.isFinite(asOf.getTime())) return null;
  return Math.max(0, Math.floor((asOf.getTime() - endedAt) / DAY_IN_MS));
}

/**
 * Calculates ratios without inventing values for missing or non-meaningful
 * denominators. Ratios and growth rates are returned as decimals (0.2 = 20%).
 */
export function calculateInvestmentMetrics(
  inputs: FinancialMetricInputs,
  asOf = new Date(),
): InvestmentMetrics {
  const calculatedEps = divide(inputs.ttmNetIncome, inputs.ttmDilutedShares);
  const eps = calculatedEps ?? finite(inputs.ttmDilutedEps);
  const priorCalculatedEps = divide(inputs.priorTtmNetIncome, inputs.priorDilutedShares);
  const priorEps = priorCalculatedEps ?? finite(inputs.priorTtmDilutedEps);
  const annualEps = divide(inputs.annualNetIncome, inputs.annualDilutedShares)
    ?? finite(inputs.annualDilutedEps);
  const priorAnnualEps = divide(inputs.priorAnnualNetIncome, inputs.priorAnnualDilutedShares)
    ?? finite(inputs.priorAnnualDilutedEps);
  const bps = divide(inputs.equity, inputs.sharesOutstanding);
  const per = inputs.price !== null && inputs.price > 0 && eps !== null && eps > 0
    ? inputs.price / eps
    : null;
  const pbr = inputs.price !== null && inputs.price > 0 && bps !== null && bps > 0
    ? inputs.price / bps
    : null;
  const averageEquity = average(inputs.equity, inputs.priorEquity);
  const averageAssets = average(inputs.assets, inputs.priorAssets);
  const fcf = inputs.operatingCashFlow !== null && inputs.capex !== null
    ? inputs.operatingCashFlow - inputs.capex
    : null;
  const annualBps = divide(inputs.annualEquity, inputs.annualSharesOutstanding);
  const priorAnnualBps = divide(inputs.priorAnnualEquity, inputs.priorAnnualSharesOutstanding);
  const ttmRevenueGrowth = growth(inputs.ttmRevenue, inputs.priorTtmRevenue);
  const ttmEpsGrowth = growth(eps, priorEps);
  const ttmDilution = growth(inputs.ttmDilutedShares, inputs.priorDilutedShares);

  return {
    eps,
    bps,
    per,
    pbr,
    roe: divide(inputs.ttmNetIncome, averageEquity),
    roa: divide(inputs.ttmNetIncome, averageAssets),
    debtToEquity: divide(inputs.liabilities, inputs.equity),
    currentRatio: divide(inputs.currentAssets, inputs.currentLiabilities),
    interestCoverage: divide(inputs.ttmOperatingIncome, inputs.interestExpense),
    fcf,
    fcfMargin: divide(fcf, inputs.ttmRevenue),
    revenueGrowth: ttmRevenueGrowth ?? growth(inputs.annualRevenue, inputs.priorAnnualRevenue),
    epsGrowth: ttmEpsGrowth ?? growth(annualEps, priorAnnualEps),
    bpsGrowth: growth(annualBps, priorAnnualBps),
    dilutionRate: ttmDilution ?? growth(inputs.annualDilutedShares, inputs.priorAnnualDilutedShares),
    filingAgeDays: filingAge(inputs.latestPeriodEnd, asOf),
  };
}
