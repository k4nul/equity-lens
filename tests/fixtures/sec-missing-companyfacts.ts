import type { SecCompanyFactsPayload } from "@/lib/finance/xbrl-normalizer";

export const secMissingCompanyFactsFixture = {
  cik: 999999,
  entityName: "Sparse Fixture Corporation",
  facts: {
    "us-gaap": {
      SalesRevenueNet: {
        units: {
          USD: [
            {
              start: "2024-01-01",
              end: "2024-12-31",
              val: 42,
              accn: "0000999999-25-000001",
              fy: 2024,
              fp: "FY",
              form: "10-K",
              filed: "2025-02-15",
              frame: "CY2024",
            },
          ],
        },
      },
      Assets: {
        units: {
          USD: [
            {
              end: "2024-12-31",
              val: 100,
              accn: "0000999999-25-000001",
              fy: 2024,
              fp: "FY",
              form: "10-K",
              filed: "2025-02-15",
              frame: "CY2024Q4I",
            },
          ],
        },
      },
    },
  },
} satisfies SecCompanyFactsPayload;
