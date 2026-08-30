import type {
  FinancialMetricInputs,
  FinancialPeriod,
  FinancialValue,
  Financials,
  SourcePeriod,
} from "@/lib/types";

const DAY_IN_MS = 24 * 60 * 60 * 1_000;

export type SecFact = {
  start?: string;
  end: string;
  val: number;
  accn?: string;
  fy?: number | null;
  fp?: string | null;
  form: string;
  filed: string;
  frame?: string | null;
};

export type SecCompanyFactsPayload = {
  cik: number | string;
  entityName: string;
  facts: Record<string, Record<string, { units: Record<string, SecFact[]> }>>;
};

export type NormalizedSecFinancials = Omit<Financials, "metrics">;

const FINANCIAL_FIELDS = [
  "revenue",
  "grossProfit",
  "operatingIncome",
  "netIncome",
  "dilutedEps",
  "basicEps",
  "assets",
  "currentAssets",
  "liabilities",
  "currentLiabilities",
  "equity",
  "cash",
  "sharesOutstanding",
  "dilutedShares",
  "operatingCashFlow",
  "capex",
  "longTermDebt",
  "interestExpense",
] as const;

type FinancialField = (typeof FINANCIAL_FIELDS)[number];
type FactKind = "duration" | "instant";
type UnitKind = "currency" | "per-share" | "shares";

type ConceptSpec = {
  tags: readonly string[];
  factKind: FactKind;
  unitKind: UnitKind;
};

/** Ordered by preference; lower-priority concepts fill only missing periods. */
export const CONCEPT_FALLBACKS = {
  revenue: [
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "Revenues",
    "SalesRevenueNet",
  ],
  grossProfit: ["GrossProfit"],
  operatingIncome: ["OperatingIncomeLoss"],
  netIncome: ["NetIncomeLoss", "ProfitLoss"],
  dilutedEps: ["EarningsPerShareDiluted"],
  basicEps: ["EarningsPerShareBasic"],
  assets: ["Assets"],
  currentAssets: ["AssetsCurrent"],
  liabilities: ["Liabilities"],
  currentLiabilities: ["LiabilitiesCurrent"],
  equity: [
    "StockholdersEquity",
    "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
  ],
  cash: [
    "CashAndCashEquivalentsAtCarryingValue",
    "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
  ],
  sharesOutstanding: ["CommonStockSharesOutstanding"],
  dilutedShares: ["WeightedAverageNumberOfDilutedSharesOutstanding"],
  operatingCashFlow: ["NetCashProvidedByUsedInOperatingActivities"],
  capex: ["PaymentsToAcquirePropertyPlantAndEquipment"],
  longTermDebt: ["LongTermDebt", "LongTermDebtNoncurrent", "LongTermDebtCurrent"],
  interestExpense: ["InterestExpenseNonOperating", "InterestAndDebtExpense"],
} as const satisfies Record<FinancialField, readonly string[]>;

const CONCEPT_SPECS: Record<FinancialField, ConceptSpec> = {
  revenue: { tags: CONCEPT_FALLBACKS.revenue, factKind: "duration", unitKind: "currency" },
  grossProfit: { tags: CONCEPT_FALLBACKS.grossProfit, factKind: "duration", unitKind: "currency" },
  operatingIncome: { tags: CONCEPT_FALLBACKS.operatingIncome, factKind: "duration", unitKind: "currency" },
  netIncome: { tags: CONCEPT_FALLBACKS.netIncome, factKind: "duration", unitKind: "currency" },
  dilutedEps: { tags: CONCEPT_FALLBACKS.dilutedEps, factKind: "duration", unitKind: "per-share" },
  basicEps: { tags: CONCEPT_FALLBACKS.basicEps, factKind: "duration", unitKind: "per-share" },
  assets: { tags: CONCEPT_FALLBACKS.assets, factKind: "instant", unitKind: "currency" },
  currentAssets: { tags: CONCEPT_FALLBACKS.currentAssets, factKind: "instant", unitKind: "currency" },
  liabilities: { tags: CONCEPT_FALLBACKS.liabilities, factKind: "instant", unitKind: "currency" },
  currentLiabilities: { tags: CONCEPT_FALLBACKS.currentLiabilities, factKind: "instant", unitKind: "currency" },
  equity: { tags: CONCEPT_FALLBACKS.equity, factKind: "instant", unitKind: "currency" },
  cash: { tags: CONCEPT_FALLBACKS.cash, factKind: "instant", unitKind: "currency" },
  sharesOutstanding: { tags: CONCEPT_FALLBACKS.sharesOutstanding, factKind: "instant", unitKind: "shares" },
  dilutedShares: { tags: CONCEPT_FALLBACKS.dilutedShares, factKind: "duration", unitKind: "shares" },
  operatingCashFlow: { tags: CONCEPT_FALLBACKS.operatingCashFlow, factKind: "duration", unitKind: "currency" },
  capex: { tags: CONCEPT_FALLBACKS.capex, factKind: "duration", unitKind: "currency" },
  longTermDebt: { tags: CONCEPT_FALLBACKS.longTermDebt, factKind: "instant", unitKind: "currency" },
  interestExpense: { tags: CONCEPT_FALLBACKS.interestExpense, factKind: "duration", unitKind: "currency" },
};

const DERIVABLE_DURATION_FIELDS = new Set<FinancialField>([
  "revenue",
  "grossProfit",
  "operatingIncome",
  "netIncome",
  "operatingCashFlow",
  "capex",
  "interestExpense",
]);

const PERIOD_ANCHOR_FIELDS = [
  "revenue",
  "operatingIncome",
  "netIncome",
  "dilutedEps",
  "operatingCashFlow",
] as const satisfies readonly FinancialField[];

const ANNUAL_FORMS = new Set(["10-K", "20-F", "40-F"]);
const QUARTERLY_FORMS = new Set(["10-Q"]);

type Observation = {
  value: number;
  unit: string;
  start: string | null;
  end: string;
  filed: string;
  form: string;
  fiscalYear: number | null;
  fiscalPeriod: string | null;
  frame: string | null;
  accession: string | null;
  tag: string;
  tagPriority: number;
  derived: boolean;
};

type FieldSeries = {
  annual: Map<string, Observation>;
  quarterly: Map<string, Observation>;
  points: Map<string, Observation>;
};

function baseForm(form: string) {
  return form.toUpperCase().replace(/\/A$/, "");
}

function isSupportedForm(form: string) {
  const normalized = baseForm(form);
  return ANNUAL_FORMS.has(normalized) || QUARTERLY_FORMS.has(normalized);
}

function isAnnualForm(form: string) {
  return ANNUAL_FORMS.has(baseForm(form));
}

function isQuarterlyForm(form: string) {
  return QUARTERLY_FORMS.has(baseForm(form));
}

function dateValue(value: string) {
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function durationDays(observation: Observation) {
  if (!observation.start) return null;
  const start = dateValue(observation.start);
  const end = dateValue(observation.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.floor((end - start) / DAY_IN_MS) + 1;
}

function daysBetween(start: string, end: string) {
  const startValue = dateValue(start);
  const endValue = dateValue(end);
  if (!Number.isFinite(startValue) || !Number.isFinite(endValue)) return null;
  return Math.round((endValue - startValue) / DAY_IN_MS);
}

function nextDay(value: string) {
  const parsed = dateValue(value);
  if (!Number.isFinite(parsed)) return value;
  return new Date(parsed + DAY_IN_MS).toISOString().slice(0, 10);
}

function unitMatches(unit: string, kind: UnitKind, currency: string) {
  if (kind === "shares") return /^shares$/i.test(unit);
  if (kind === "per-share") return unit.toUpperCase() === `${currency}/SHARES`;
  return unit.toUpperCase() === currency;
}

function reportingCurrency(payload: SecCompanyFactsPayload) {
  const namespace = payload.facts["us-gaap"] ?? {};
  const preferredFields: readonly FinancialField[] = ["revenue", "assets", "netIncome", "equity"];
  for (const field of preferredFields) {
    for (const tag of CONCEPT_SPECS[field].tags) {
      const concept = namespace[tag];
      if (!concept) continue;
      const candidates = Object.entries(concept.units)
        .filter(([unit]) => /^[A-Z]{3}$/i.test(unit))
        .flatMap(([unit, facts]) => facts
          .filter((fact) => (
            isSupportedForm(fact.form)
            && Number.isFinite(fact.val)
            && Number.isFinite(dateValue(fact.end))
            && Number.isFinite(dateValue(fact.filed))
          ))
          .map((fact) => ({ unit: unit.toUpperCase(), fact })))
        .sort((left, right) => (
          dateValue(right.fact.end) - dateValue(left.fact.end)
          || dateValue(right.fact.filed) - dateValue(left.fact.filed)
        ));
      if (candidates[0]) return candidates[0].unit;
    }
  }
  return "USD";
}

function collectObservations(
  payload: SecCompanyFactsPayload,
  field: FinancialField,
  currency: string,
): Observation[] {
  const namespace = payload.facts["us-gaap"] ?? {};
  const spec = CONCEPT_SPECS[field];
  const observations: Observation[] = [];

  spec.tags.forEach((tag, tagPriority) => {
    const concept = namespace[tag];
    if (!concept) return;
    for (const [unit, facts] of Object.entries(concept.units)) {
      if (!unitMatches(unit, spec.unitKind, currency)) continue;
      for (const fact of facts) {
        if (!Number.isFinite(fact.val) || !isSupportedForm(fact.form)) continue;
        if (!Number.isFinite(dateValue(fact.end)) || !Number.isFinite(dateValue(fact.filed))) continue;
        observations.push({
          value: fact.val,
          unit,
          start: fact.start ?? null,
          end: fact.end,
          filed: fact.filed,
          form: fact.form.toUpperCase(),
          fiscalYear: fact.fy ?? null,
          fiscalPeriod: fact.fp?.toUpperCase() ?? null,
          frame: fact.frame ?? null,
          accession: fact.accn ?? null,
          tag,
          tagPriority,
          derived: false,
        });
      }
    }
  });

  return observations;
}

function chooseBest(observations: Observation[]) {
  return [...observations].sort((left, right) => {
    const filedDifference = dateValue(right.filed) - dateValue(left.filed);
    if (filedDifference !== 0) return filedDifference;
    const amendmentDifference = Number(right.form.endsWith("/A")) - Number(left.form.endsWith("/A"));
    if (amendmentDifference !== 0) return amendmentDifference;
    if (left.tagPriority !== right.tagPriority) return left.tagPriority - right.tagPriority;
    return (right.accession ?? "").localeCompare(left.accession ?? "");
  })[0];
}

function selectByEnd(
  observations: Observation[],
  predicate: (observation: Observation) => boolean,
) {
  const grouped = new Map<string, Observation[]>();
  for (const observation of observations) {
    if (!predicate(observation)) continue;
    const values = grouped.get(observation.end) ?? [];
    values.push(observation);
    grouped.set(observation.end, values);
  }
  return new Map(
    [...grouped].map(([end, values]) => [end, chooseBest(values)]),
  );
}

function isAnnualDuration(observation: Observation) {
  const days = durationDays(observation);
  return isAnnualForm(observation.form) && days !== null && days >= 300 && days <= 430;
}

function isIndependentQuarter(observation: Observation) {
  const days = durationDays(observation);
  return days !== null && days >= 45 && days <= 140;
}

function derivedObservation(
  current: Observation,
  previous: Observation,
  fiscalPeriod: string | null = current.fiscalPeriod,
): Observation {
  return {
    ...current,
    value: current.value - previous.value,
    start: nextDay(previous.end),
    fiscalPeriod,
    frame: null,
    derived: true,
  };
}

function buildQuarterlySeries(
  observations: Observation[],
  annual: Map<string, Observation>,
  derivable: boolean,
) {
  const quarterly = selectByEnd(observations, isIndependentQuarter);
  if (!derivable) return quarterly;

  const fiscalStarts = new Map<string, Observation[]>();
  for (const observation of observations) {
    const days = durationDays(observation);
    if (!observation.start || !isQuarterlyForm(observation.form) || days === null || days > 320) continue;
    const values = fiscalStarts.get(observation.start) ?? [];
    values.push(observation);
    fiscalStarts.set(observation.start, values);
  }

  for (const values of fiscalStarts.values()) {
    const byEnd = selectByEnd(values, () => true);
    const ordered = [...byEnd.values()].sort((left, right) => dateValue(left.end) - dateValue(right.end));
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      const currentDuration = durationDays(current);
      const gap = daysBetween(previous.end, current.end);
      if (
        quarterly.has(current.end)
        || currentDuration === null
        || currentDuration <= 140
        || gap === null
        || gap < 45
        || gap > 140
      ) continue;
      quarterly.set(current.end, derivedObservation(current, previous));
    }
  }

  const cumulative = observations.filter((observation) => {
    const days = durationDays(observation);
    return Boolean(
      observation.start
      && isQuarterlyForm(observation.form)
      && days !== null
      && days > 140
      && days <= 320,
    );
  });

  for (const annualObservation of annual.values()) {
    if (quarterly.has(annualObservation.end) || !annualObservation.start) continue;
    const cumulativeByEnd = selectByEnd(
      cumulative.filter((observation) => observation.start === annualObservation.start),
      (observation) => dateValue(observation.end) < dateValue(annualObservation.end),
    );
    const priorYtd = [...cumulativeByEnd.values()]
      .sort((left, right) => dateValue(right.end) - dateValue(left.end))[0];
    if (!priorYtd) continue;
    const gap = daysBetween(priorYtd.end, annualObservation.end);
    if (gap === null || gap < 45 || gap > 140) continue;
    quarterly.set(
      annualObservation.end,
      derivedObservation(annualObservation, priorYtd, "Q4"),
    );
  }

  return quarterly;
}

function buildFieldSeries(
  payload: SecCompanyFactsPayload,
  field: FinancialField,
  currency: string,
): FieldSeries {
  const observations = collectObservations(payload, field, currency);
  const spec = CONCEPT_SPECS[field];
  if (spec.factKind === "instant") {
    return {
      annual: new Map(),
      quarterly: new Map(),
      points: selectByEnd(observations, (observation) => observation.start === null),
    };
  }

  const annual = selectByEnd(observations, isAnnualDuration);
  return {
    annual,
    quarterly: buildQuarterlySeries(
      observations,
      annual,
      DERIVABLE_DURATION_FIELDS.has(field),
    ),
    points: new Map(),
  };
}

function toSourcePeriod(observation: Observation): SourcePeriod {
  return {
    start: observation.start,
    end: observation.end,
    filed: observation.filed,
    form: observation.form,
    fiscalYear: observation.fiscalYear,
    fiscalPeriod: observation.fiscalPeriod,
    frame: observation.frame,
  };
}

function toFinancialValue(
  observation: Observation | undefined,
  periodType: "annual" | "quarterly",
): FinancialValue {
  if (!observation) {
    return {
      value: null,
      unit: null,
      period: null,
      missingReason: periodType === "quarterly"
        ? "해당 회계기간의 독립 분기값을 확인할 수 없습니다."
        : "해당 연간 회계기간의 공시값을 확인할 수 없습니다.",
    };
  }
  return {
    value: observation.value,
    unit: observation.unit,
    period: toSourcePeriod(observation),
    missingReason: null,
  };
}

function fieldObservation(
  series: Record<FinancialField, FieldSeries>,
  field: FinancialField,
  periodType: "annual" | "quarterly",
  end: string,
) {
  const fieldSeries = series[field];
  return periodType === "annual"
    ? fieldSeries.annual.get(end) ?? fieldSeries.points.get(end)
    : fieldSeries.quarterly.get(end) ?? fieldSeries.points.get(end);
}

function observationsAt(
  series: Record<FinancialField, FieldSeries>,
  periodType: "annual" | "quarterly",
  end: string,
) {
  return FINANCIAL_FIELDS
    .map((field) => fieldObservation(series, field, periodType, end))
    .filter((value): value is Observation => value !== undefined);
}

function frameYear(frame: string | null) {
  const match = frame?.match(/CY(\d{4})/i);
  return match ? Number(match[1]) : null;
}

function fiscalPeriodFor(observations: Observation[], periodType: "annual" | "quarterly") {
  if (periodType === "annual") return "FY";
  for (const observation of observations) {
    if (/^Q[1-4]$/.test(observation.fiscalPeriod ?? "")) return observation.fiscalPeriod;
  }
  for (const observation of observations) {
    const frameMatch = observation.frame?.match(/Q([1-4])/i);
    if (frameMatch) return `Q${frameMatch[1]}`;
  }
  return null;
}

function buildPeriod(
  series: Record<FinancialField, FieldSeries>,
  end: string,
  periodType: "annual" | "quarterly",
): FinancialPeriod {
  const observations = observationsAt(series, periodType, end);
  const latest = [...observations].sort((left, right) => dateValue(right.filed) - dateValue(left.filed))[0];
  const fiscalPeriod = fiscalPeriodFor(observations, periodType);
  const fiscalYear = observations.map((observation) => observation.fiscalYear).find((year) => year !== null)
    ?? observations.map((observation) => frameYear(observation.frame)).find((year) => year !== null)
    ?? new Date(`${end}T00:00:00Z`).getUTCFullYear();
  const value = (field: FinancialField) => toFinancialValue(
    fieldObservation(series, field, periodType, end),
    periodType,
  );

  return {
    label: periodType === "annual"
      ? `FY ${fiscalYear} · ${end}`
      : `${fiscalYear} ${fiscalPeriod ?? "분기"} · ${end}`,
    periodType,
    periodEnd: end,
    filedAt: latest?.filed ?? "",
    form: latest?.form ?? "",
    fiscalYear,
    fiscalPeriod,
    revenue: value("revenue"),
    grossProfit: value("grossProfit"),
    operatingIncome: value("operatingIncome"),
    netIncome: value("netIncome"),
    dilutedEps: value("dilutedEps"),
    basicEps: value("basicEps"),
    assets: value("assets"),
    currentAssets: value("currentAssets"),
    liabilities: value("liabilities"),
    currentLiabilities: value("currentLiabilities"),
    equity: value("equity"),
    cash: value("cash"),
    sharesOutstanding: value("sharesOutstanding"),
    dilutedShares: value("dilutedShares"),
    operatingCashFlow: value("operatingCashFlow"),
    capex: value("capex"),
    longTermDebt: value("longTermDebt"),
    interestExpense: value("interestExpense"),
  };
}

function sortedEnds(values: Iterable<string>) {
  return [...new Set(values)].sort((left, right) => dateValue(right) - dateValue(left));
}

function periodEnds(
  series: Record<FinancialField, FieldSeries>,
  periodType: "annual" | "quarterly",
) {
  const key = periodType === "annual" ? "annual" : "quarterly";
  const anchored = PERIOD_ANCHOR_FIELDS.flatMap((field) => [...series[field][key].keys()]);
  if (anchored.length > 0) return sortedEnds(anchored);
  return sortedEnds(FINANCIAL_FIELDS.flatMap((field) => [...series[field][key].keys()]));
}

function observationValue(observation: Observation | undefined) {
  return observation && Number.isFinite(observation.value) ? observation.value : null;
}

function consecutiveQuarterEnds(ends: string[], expectedLength = 4) {
  if (ends.length !== expectedLength) return false;
  return ends.slice(0, -1).every((newerEnd, index) => {
    const olderEnd = ends[index + 1];
    const gap = daysBetween(olderEnd, newerEnd);
    return gap !== null && gap >= 45 && gap <= 140;
  });
}

function sumQuarterly(
  series: Record<FinancialField, FieldSeries>,
  field: FinancialField,
  ends: string[],
) {
  if (!consecutiveQuarterEnds(ends)) return null;
  const values = ends.map((end) => observationValue(series[field].quarterly.get(end)));
  if (values.some((value) => value === null)) return null;
  return (values as number[]).reduce((total, value) => total + value, 0);
}

function averageQuarterly(
  series: Record<FinancialField, FieldSeries>,
  field: FinancialField,
  ends: string[],
) {
  const sum = sumQuarterly(series, field, ends);
  return sum === null ? null : sum / 4;
}

function annualValue(
  series: Record<FinancialField, FieldSeries>,
  field: FinancialField,
  annualEnds: string[],
  index: number,
) {
  const end = annualEnds[index];
  return end ? observationValue(series[field].annual.get(end)) : null;
}

function currentFlow(
  series: Record<FinancialField, FieldSeries>,
  field: FinancialField,
  quarterEnds: string[],
) {
  return sumQuarterly(series, field, quarterEnds.slice(0, 4));
}

function priorFlow(
  series: Record<FinancialField, FieldSeries>,
  field: FinancialField,
  quarterEnds: string[],
) {
  if (!consecutiveQuarterEnds(quarterEnds.slice(0, 8), 8)) return null;
  return sumQuarterly(series, field, quarterEnds.slice(4, 8));
}

function priorYearEnd(ends: string[], latest: string | null) {
  if (!latest) return null;
  const candidates = ends
    .map((end) => ({ end, gap: daysBetween(end, latest) }))
    .filter((candidate): candidate is { end: string; gap: number } => (
      candidate.gap !== null && candidate.gap >= 270 && candidate.gap <= 460
    ))
    .sort((left, right) => Math.abs(left.gap - 365) - Math.abs(right.gap - 365));
  return candidates[0]?.end ?? null;
}

function latestFiledAt(
  series: Record<FinancialField, FieldSeries>,
  latestPeriodEnd: string | null,
) {
  if (!latestPeriodEnd) return null;
  const observations = FINANCIAL_FIELDS.flatMap((field) => [
    series[field].annual.get(latestPeriodEnd),
    series[field].quarterly.get(latestPeriodEnd),
    series[field].points.get(latestPeriodEnd),
  ]).filter((value): value is Observation => value !== undefined);
  return observations.sort((left, right) => dateValue(right.filed) - dateValue(left.filed))[0]?.filed ?? null;
}

function buildInputs(
  series: Record<FinancialField, FieldSeries>,
  annualEnds: string[],
  quarterEnds: string[],
): FinancialMetricInputs {
  const balanceAnchorFields: readonly FinancialField[] = ["assets", "equity", "liabilities"];
  const balanceAnchor = balanceAnchorFields.find((field) => series[field].points.size > 0);
  const balanceEnds = balanceAnchor ? sortedEnds(series[balanceAnchor].points.keys()) : [];
  const latestBalanceSheetEnd = balanceEnds[0] ?? null;
  const priorBalanceSheetEnd = priorYearEnd(balanceEnds, latestBalanceSheetEnd);
  const pointValue = (field: FinancialField, end: string | null) => end
    ? observationValue(series[field].points.get(end))
    : null;
  const annualPointValue = (field: FinancialField, index: number) => {
    const end = annualEnds[index];
    return end ? observationValue(series[field].points.get(end)) : null;
  };
  const currentQuarterEnds = quarterEnds.slice(0, 4);
  const priorQuarterEnds = quarterEnds.slice(4, 8);
  const latestPeriodEnd = sortedEnds([
    ...(annualEnds[0] ? [annualEnds[0]] : []),
    ...(quarterEnds[0] ? [quarterEnds[0]] : []),
    ...(latestBalanceSheetEnd ? [latestBalanceSheetEnd] : []),
  ])[0] ?? null;

  return {
    price: null,
    ttmRevenue: currentFlow(series, "revenue", quarterEnds),
    priorTtmRevenue: priorFlow(series, "revenue", quarterEnds),
    annualRevenue: annualValue(series, "revenue", annualEnds, 0),
    priorAnnualRevenue: annualValue(series, "revenue", annualEnds, 1),
    ttmOperatingIncome: currentFlow(series, "operatingIncome", quarterEnds),
    ttmNetIncome: currentFlow(series, "netIncome", quarterEnds),
    priorTtmNetIncome: priorFlow(series, "netIncome", quarterEnds),
    annualNetIncome: annualValue(series, "netIncome", annualEnds, 0),
    priorAnnualNetIncome: annualValue(series, "netIncome", annualEnds, 1),
    ttmDilutedEps: currentFlow(series, "dilutedEps", quarterEnds),
    priorTtmDilutedEps: priorFlow(series, "dilutedEps", quarterEnds),
    annualDilutedEps: annualValue(series, "dilutedEps", annualEnds, 0),
    priorAnnualDilutedEps: annualValue(series, "dilutedEps", annualEnds, 1),
    ttmDilutedShares: averageQuarterly(series, "dilutedShares", currentQuarterEnds),
    priorDilutedShares: consecutiveQuarterEnds(quarterEnds.slice(0, 8), 8)
      ? averageQuarterly(series, "dilutedShares", priorQuarterEnds)
      : null,
    annualDilutedShares: annualValue(series, "dilutedShares", annualEnds, 0),
    priorAnnualDilutedShares: annualValue(series, "dilutedShares", annualEnds, 1),
    assets: pointValue("assets", latestBalanceSheetEnd),
    priorAssets: pointValue("assets", priorBalanceSheetEnd),
    currentAssets: pointValue("currentAssets", latestBalanceSheetEnd),
    liabilities: pointValue("liabilities", latestBalanceSheetEnd),
    longTermDebt: pointValue("longTermDebt", latestBalanceSheetEnd),
    currentLiabilities: pointValue("currentLiabilities", latestBalanceSheetEnd),
    equity: pointValue("equity", latestBalanceSheetEnd),
    priorEquity: pointValue("equity", priorBalanceSheetEnd),
    annualEquity: annualPointValue("equity", 0),
    priorAnnualEquity: annualPointValue("equity", 1),
    sharesOutstanding: pointValue("sharesOutstanding", latestBalanceSheetEnd),
    priorSharesOutstanding: pointValue("sharesOutstanding", priorBalanceSheetEnd),
    annualSharesOutstanding: annualPointValue("sharesOutstanding", 0),
    priorAnnualSharesOutstanding: annualPointValue("sharesOutstanding", 1),
    operatingCashFlow: currentFlow(series, "operatingCashFlow", quarterEnds),
    capex: currentFlow(series, "capex", quarterEnds),
    interestExpense: currentFlow(series, "interestExpense", quarterEnds),
    latestPeriodEnd,
  };
}

function buildWarnings(
  series: Record<FinancialField, FieldSeries>,
  quarterEnds: string[],
  inputs: FinancialMetricInputs,
) {
  const warnings: string[] = [];
  if (!consecutiveQuarterEnds(quarterEnds.slice(0, 4))) {
    warnings.push("최근 4개 연속 독립 분기를 확인할 수 없어 TTM 지표를 결측 처리했습니다.");
  }
  if (inputs.assets === null || inputs.equity === null) {
    warnings.push("최신 재무상태표의 자산 또는 자본 값이 없어 일부 안전성 지표를 계산할 수 없습니다.");
  }
  const calculatedEps = inputs.ttmNetIncome !== null
    && inputs.ttmDilutedShares !== null
    && inputs.ttmDilutedShares > 0
    ? inputs.ttmNetIncome / inputs.ttmDilutedShares
    : null;
  if (
    calculatedEps !== null
    && inputs.ttmDilutedEps !== null
    && Math.abs(calculatedEps - inputs.ttmDilutedEps) / Math.max(Math.abs(calculatedEps), 0.01) > 0.15
  ) {
    warnings.push("순이익과 희석가중평균주식수로 계산한 EPS가 공시 희석 EPS 합계와 유의하게 다릅니다.");
  }
  if (FINANCIAL_FIELDS.some((field) => [...series[field].quarterly.values()].some((observation) => observation.derived))) {
    warnings.push("누적 공시만 제공된 일부 기간은 연속 누적값의 차이로 독립 분기값을 계산했습니다.");
  }
  return warnings;
}

export function normalizeSecCompanyFacts(
  payload: SecCompanyFactsPayload,
  symbol: string,
  cik: string,
  fetchedAt = new Date().toISOString(),
): NormalizedSecFinancials {
  const currency = reportingCurrency(payload);
  const series = Object.fromEntries(
    FINANCIAL_FIELDS.map((field) => [field, buildFieldSeries(payload, field, currency)]),
  ) as Record<FinancialField, FieldSeries>;
  const allAnnualEnds = periodEnds(series, "annual");
  const allQuarterEnds = periodEnds(series, "quarterly");
  const annual = allAnnualEnds.slice(0, 5).map((end) => buildPeriod(series, end, "annual"));
  const quarterly = allQuarterEnds.slice(0, 4).map((end) => buildPeriod(series, end, "quarterly"));
  const inputs = buildInputs(series, allAnnualEnds, allQuarterEnds);

  return {
    symbol,
    cik,
    entityName: payload.entityName,
    currency,
    latestFiledAt: latestFiledAt(series, inputs.latestPeriodEnd),
    latestPeriodEnd: inputs.latestPeriodEnd,
    annual,
    quarterly,
    inputs,
    warnings: buildWarnings(series, allQuarterEnds, inputs),
    fetchedAt,
  };
}
