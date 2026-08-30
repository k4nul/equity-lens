import type { ScoringInput } from "../../lib/finance/scoring";

export const EMPTY_SCORING_INPUT: ScoringInput = {
  roe: null,
  roa: null,
  eps: null,
  bps: null,
  epsGrowth: null,
  per: null,
  pbr: null,
  debtToEquity: null,
  currentRatio: null,
  interestCoverage: null,
  revenueGrowth: null,
  fcfMargin: null,
  bpsGrowth: null,
  dilutionRate: null,
  filingAgeDays: null,
};

export function makeScoringInput(
  overrides: Partial<ScoringInput> = {},
): ScoringInput {
  return { ...EMPTY_SCORING_INPUT, ...overrides };
}

export const HEALTHY_COMPANY_SCORING_FIXTURE: ScoringInput = {
  roe: 0.24,
  roa: 0.12,
  eps: 6.5,
  bps: 25,
  epsGrowth: 0.24,
  per: 18,
  pbr: 1.4,
  debtToEquity: 0.25,
  currentRatio: 2,
  interestCoverage: 10,
  revenueGrowth: 0.22,
  fcfMargin: 0.21,
  bpsGrowth: 0.16,
  dilutionRate: -0.01,
  filingAgeDays: 90,
};

export const LOSS_AND_HIGH_DEBT_SCORING_FIXTURE: ScoringInput = {
  roe: -0.15,
  roa: -0.08,
  eps: -2,
  bps: -5,
  epsGrowth: -0.5,
  per: -10,
  pbr: -4,
  debtToEquity: 3,
  currentRatio: 0.5,
  interestCoverage: 0.5,
  revenueGrowth: -0.2,
  fcfMargin: -0.1,
  bpsGrowth: -0.1,
  dilutionRate: 0.1,
  filingAgeDays: 300,
};
