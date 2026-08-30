import type { SecCompanyFactsPayload, SecFact } from "@/lib/finance/xbrl-normalizer";

type FactOverrides = Partial<SecFact> & Pick<SecFact, "start" | "end" | "val" | "form" | "filed">;

function fact(input: FactOverrides): SecFact {
  return {
    accn: `${input.filed.replaceAll("-", "")}-${Math.abs(input.val).toString().replace(".", "")}`,
    fy: Number(input.end.slice(0, 4)),
    fp: "FY",
    ...input,
  };
}

function flowFacts(multiplier: number): SecFact[] {
  return [
    fact({
      start: "2023-01-01",
      end: "2023-12-31",
      val: 500 * multiplier,
      form: "10-K",
      filed: "2024-02-01",
      frame: "CY2023",
    }),
    fact({
      start: "2023-01-01",
      end: "2023-12-31",
      val: 505 * multiplier,
      form: "10-K",
      filed: "2025-02-10",
      fy: 2024,
      frame: "CY2023",
    }),
    fact({
      start: "2024-01-01",
      end: "2024-03-31",
      val: 100 * multiplier,
      form: "10-Q",
      filed: "2024-05-01",
      fp: "Q1",
      frame: "CY2024Q1",
    }),
    fact({
      start: "2024-01-01",
      end: "2024-06-30",
      val: 230 * multiplier,
      form: "10-Q",
      filed: "2024-08-01",
      fp: "Q2",
    }),
    fact({
      start: "2024-04-01",
      end: "2024-06-30",
      val: 130 * multiplier,
      form: "10-Q",
      filed: "2024-08-01",
      fp: "Q2",
      frame: "CY2024Q2",
    }),
    fact({
      start: "2024-04-01",
      end: "2024-06-30",
      val: 135 * multiplier,
      form: "10-Q/A",
      filed: "2024-08-15",
      fp: "Q2",
      frame: "CY2024Q2",
    }),
    fact({
      start: "2024-01-01",
      end: "2024-09-30",
      val: 390 * multiplier,
      form: "10-Q",
      filed: "2024-11-01",
      fp: "Q3",
    }),
    fact({
      start: "2024-01-01",
      end: "2024-12-31",
      val: 600 * multiplier,
      form: "10-K",
      filed: "2025-02-01",
      frame: "CY2024",
    }),
    fact({
      start: "2024-01-01",
      end: "2024-12-31",
      val: 610 * multiplier,
      form: "10-K/A",
      filed: "2025-02-20",
      frame: "CY2024",
    }),
  ];
}

function pointFacts(
  priorValue: number,
  latestValue: number,
  options: { latestBaseValue?: number } = {},
): SecFact[] {
  return [
    fact({
      start: undefined,
      end: "2023-12-31",
      val: priorValue,
      form: "10-K",
      filed: "2024-02-01",
      frame: "CY2023Q4I",
    }),
    fact({
      start: undefined,
      end: "2024-09-30",
      val: (priorValue + latestValue) / 2,
      form: "10-Q",
      filed: "2024-11-01",
      fp: "Q3",
      frame: "CY2024Q3I",
    }),
    fact({
      start: undefined,
      end: "2024-12-31",
      val: options.latestBaseValue ?? latestValue - 10,
      form: "10-K",
      filed: "2025-02-01",
      frame: "CY2024Q4I",
    }),
    fact({
      start: undefined,
      end: "2024-12-31",
      val: latestValue,
      form: "10-K/A",
      filed: "2025-02-20",
      frame: "CY2024Q4I",
    }),
  ];
}

const dilutedShareFacts: SecFact[] = [
  fact({ start: "2023-01-01", end: "2023-12-31", val: 9_500_000, form: "10-K", filed: "2024-02-01", frame: "CY2023" }),
  fact({ start: "2024-01-01", end: "2024-03-31", val: 10_000_000, form: "10-Q", filed: "2024-05-01", fp: "Q1", frame: "CY2024Q1" }),
  fact({ start: "2024-04-01", end: "2024-06-30", val: 10_100_000, form: "10-Q", filed: "2024-08-01", fp: "Q2", frame: "CY2024Q2" }),
  fact({ start: "2024-07-01", end: "2024-09-30", val: 10_200_000, form: "10-Q", filed: "2024-11-01", fp: "Q3", frame: "CY2024Q3" }),
  fact({ start: "2024-10-01", end: "2024-12-31", val: 10_300_000, form: "10-K", filed: "2025-02-20", fp: "Q4", frame: "CY2024Q4" }),
  fact({ start: "2024-01-01", end: "2024-12-31", val: 10_150_000, form: "10-K/A", filed: "2025-02-20", frame: "CY2024" }),
];

export const secCompanyFactsFixture = {
  cik: 123456,
  entityName: "Fixture Corporation",
  facts: {
    "us-gaap": {
      // The preferred revenue concept is intentionally absent to exercise fallback.
      Revenues: { units: { USD: flowFacts(1_000_000) } },
      GrossProfit: { units: { USD: flowFacts(400_000) } },
      OperatingIncomeLoss: { units: { USD: flowFacts(200_000) } },
      NetIncomeLoss: { units: { USD: flowFacts(100_000) } },
      EarningsPerShareDiluted: { units: { "USD/shares": flowFacts(0.01) } },
      EarningsPerShareBasic: { units: { "USD/shares": flowFacts(0.011) } },
      NetCashProvidedByUsedInOperatingActivities: { units: { USD: flowFacts(150_000) } },
      PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: flowFacts(30_000) } },
      WeightedAverageNumberOfDilutedSharesOutstanding: { units: { shares: dilutedShareFacts } },
      Assets: { units: { USD: pointFacts(800_000_000, 1_010_000_000, { latestBaseValue: 1_000_000_000 }) } },
      AssetsCurrent: { units: { USD: pointFacts(300_000_000, 420_000_000) } },
      Liabilities: { units: { USD: pointFacts(400_000_000, 460_000_000) } },
      LiabilitiesCurrent: { units: { USD: pointFacts(160_000_000, 180_000_000) } },
      // The preferred equity concept is intentionally absent to exercise fallback.
      StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest: {
        units: { USD: pointFacts(400_000_000, 550_000_000) },
      },
      CashAndCashEquivalentsAtCarryingValue: { units: { USD: pointFacts(90_000_000, 130_000_000) } },
      CommonStockSharesOutstanding: { units: { shares: pointFacts(9_700_000, 10_400_000) } },
      LongTermDebtNoncurrent: { units: { USD: pointFacts(140_000_000, 120_000_000) } },
    },
  },
} satisfies SecCompanyFactsPayload;
