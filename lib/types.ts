export type ApiError = {
  code: string;
  message: string;
  source?: string;
  retryable: boolean;
};

export type StockSearchResult = {
  symbol: string;
  name: string;
  exchange: string;
  type: string;
};

export type CompanyProfile = {
  symbol: string;
  name: string;
  exchange: string | null;
  industry: string | null;
  currency: string | null;
  country: string | null;
  logoUrl: string | null;
  webUrl: string | null;
};

export type MarketState = {
  exchange: string;
  isOpen: boolean;
  session: string | null;
  holiday: string | null;
  providerTimestamp: string | null;
};

export type Quote = {
  symbol: string;
  current: number;
  change: number | null;
  changePercent: number | null;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  providerTimestamp: string;
  fetchedAt: string;
};

export type QuoteFreshness =
  | "LIVE_UPDATING"
  | "POSSIBLY_DELAYED"
  | "MARKET_CLOSED"
  | "UPDATE_FAILED";

export const CHART_RANGES = ["1D", "5D", "1M", "6M", "1Y", "5Y"] as const;
export type ChartRange = (typeof CHART_RANGES)[number];

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type ChartSeries = {
  symbol: string;
  range: ChartRange;
  resolution: "5" | "15" | "60" | "D" | "W";
  candles: Candle[];
  fetchedAt: string;
};

export type NewsArticle = {
  id: string;
  headline: string;
  source: string;
  publishedAt: string;
  url: string;
  summary: string;
  imageUrl: string | null;
};

export type SourcePeriod = {
  start: string | null;
  end: string;
  filed: string;
  form: string;
  fiscalYear: number | null;
  fiscalPeriod: string | null;
  frame: string | null;
};

export type FinancialValue = {
  value: number | null;
  unit: string | null;
  period: SourcePeriod | null;
  missingReason: string | null;
};

export type FinancialPeriod = {
  label: string;
  periodType: "annual" | "quarterly";
  periodEnd: string;
  filedAt: string;
  form: string;
  fiscalYear: number | null;
  fiscalPeriod: string | null;
  revenue: FinancialValue;
  grossProfit: FinancialValue;
  operatingIncome: FinancialValue;
  netIncome: FinancialValue;
  dilutedEps: FinancialValue;
  basicEps: FinancialValue;
  assets: FinancialValue;
  currentAssets: FinancialValue;
  liabilities: FinancialValue;
  currentLiabilities: FinancialValue;
  equity: FinancialValue;
  cash: FinancialValue;
  sharesOutstanding: FinancialValue;
  dilutedShares: FinancialValue;
  operatingCashFlow: FinancialValue;
  capex: FinancialValue;
  longTermDebt: FinancialValue;
  interestExpense: FinancialValue;
};

export type FinancialMetricInputs = {
  price: number | null;
  ttmRevenue: number | null;
  priorTtmRevenue: number | null;
  annualRevenue: number | null;
  priorAnnualRevenue: number | null;
  ttmOperatingIncome: number | null;
  ttmNetIncome: number | null;
  priorTtmNetIncome: number | null;
  annualNetIncome: number | null;
  priorAnnualNetIncome: number | null;
  ttmDilutedEps: number | null;
  priorTtmDilutedEps: number | null;
  annualDilutedEps: number | null;
  priorAnnualDilutedEps: number | null;
  ttmDilutedShares: number | null;
  priorDilutedShares: number | null;
  annualDilutedShares: number | null;
  priorAnnualDilutedShares: number | null;
  assets: number | null;
  priorAssets: number | null;
  currentAssets: number | null;
  liabilities: number | null;
  longTermDebt: number | null;
  currentLiabilities: number | null;
  equity: number | null;
  priorEquity: number | null;
  annualEquity: number | null;
  priorAnnualEquity: number | null;
  sharesOutstanding: number | null;
  priorSharesOutstanding: number | null;
  annualSharesOutstanding: number | null;
  priorAnnualSharesOutstanding: number | null;
  operatingCashFlow: number | null;
  capex: number | null;
  interestExpense: number | null;
  latestPeriodEnd: string | null;
};

export type InvestmentMetrics = {
  eps: number | null;
  bps: number | null;
  per: number | null;
  pbr: number | null;
  roe: number | null;
  roa: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  interestCoverage: number | null;
  fcf: number | null;
  fcfMargin: number | null;
  revenueGrowth: number | null;
  epsGrowth: number | null;
  bpsGrowth: number | null;
  dilutionRate: number | null;
  filingAgeDays: number | null;
};

export type Financials = {
  symbol: string;
  cik: string;
  entityName: string;
  currency: string;
  latestFiledAt: string | null;
  latestPeriodEnd: string | null;
  annual: FinancialPeriod[];
  quarterly: FinancialPeriod[];
  inputs: FinancialMetricInputs;
  metrics: InvestmentMetrics;
  warnings: string[];
  fetchedAt: string;
};

export type MacroIndicator = {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  observedAt: string | null;
  updatedAt: string | null;
  fetchedAt: string;
  missingReason: string | null;
};

export type MacroSnapshot = {
  targetRateLower: MacroIndicator;
  targetRateUpper: MacroIndicator;
  effectiveRate: MacroIndicator;
  cpiYearOverYear: MacroIndicator;
  unemploymentRate: MacroIndicator;
  realGdpGrowth: MacroIndicator;
  treasury10Year: MacroIndicator;
  errors: Partial<Record<string, ApiError>>;
  fetchedAt: string;
};

export type FedNewsItem = {
  id: string;
  title: string;
  publishedAt: string;
  url: string;
  summary: string;
};
