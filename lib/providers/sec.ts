import { z } from "zod";
import { getSecUserAgent } from "@/lib/env";
import { calculateInvestmentMetrics } from "@/lib/finance/calculations";
import {
  normalizeSecCompanyFacts,
  type SecCompanyFactsPayload,
} from "@/lib/finance/xbrl-normalizer";
import { AppError, fetchJson } from "@/lib/http";
import type { Financials } from "@/lib/types";
import { normalizeSymbol } from "@/lib/validation/symbol";

const SEC_FILES_BASE_URL = "https://www.sec.gov/files/";
const SEC_DATA_BASE_URL = "https://data.sec.gov/api/xbrl/";
const TICKER_CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
const COMPANY_FACTS_CACHE_TTL_MS = 12 * 60 * 60 * 1_000;
const SEC_REQUEST_INTERVAL_MS = 200;

const tickerEntrySchema = z.object({
  cik_str: z.number().int().nonnegative(),
  ticker: z.string(),
  title: z.string(),
});

const tickerListSchema = z.record(z.string(), tickerEntrySchema);

const factSchema = z.object({
  start: z.string().optional(),
  end: z.string(),
  val: z.number(),
  accn: z.string().optional(),
  fy: z.number().int().nullable().optional(),
  fp: z.string().nullable().optional(),
  form: z.string(),
  filed: z.string(),
  frame: z.string().nullable().optional(),
});

const conceptSchema = z.object({
  units: z.record(z.string(), z.array(factSchema)),
});

const companyFactsSchema = z.object({
  cik: z.union([z.number(), z.string()]),
  entityName: z.string(),
  facts: z.record(z.string(), z.record(z.string(), conceptSchema)),
});

type TickerIndex = Map<string, { cik: string; name: string }>;
type CacheEntry<T> = { value: T; expiresAt: number };

let tickerCache: CacheEntry<TickerIndex> | null = null;
let tickerRequest: Promise<TickerIndex> | null = null;
const companyFactsCache = new Map<string, CacheEntry<SecCompanyFactsPayload>>();
const companyFactsRequests = new Map<string, Promise<SecCompanyFactsPayload>>();

let nextSecRequest = Promise.resolve();
let lastSecRequestStartedAt = 0;

function paddedCik(value: number | string) {
  const digits = String(value).replace(/\D/g, "").replace(/^0+/, "");
  return (digits || "0").padStart(10, "0");
}

function secHeaders() {
  return {
    Accept: "application/json",
    "User-Agent": getSecUserAgent(),
  };
}

async function wait(ms: number) {
  await new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** Starts SEC requests at no more than five per second within this process. */
async function withSecRateLimit<T>(request: () => Promise<T>) {
  const previousRequest = nextSecRequest;
  let release!: () => void;
  nextSecRequest = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previousRequest;
  const remaining = SEC_REQUEST_INTERVAL_MS - (Date.now() - lastSecRequestStartedAt);
  if (remaining > 0) await wait(remaining);
  lastSecRequestStartedAt = Date.now();
  release();
  return request();
}

async function loadTickerIndex() {
  const now = Date.now();
  if (tickerCache && tickerCache.expiresAt > now) return tickerCache.value;
  if (tickerRequest) return tickerRequest;

  tickerRequest = withSecRateLimit(async () => {
    const payload = await fetchJson(
      new URL("company_tickers.json", SEC_FILES_BASE_URL),
      tickerListSchema,
      {
        source: "SEC EDGAR",
        headers: secHeaders(),
        next: { revalidate: 86_400 },
        timeoutMs: 10_000,
      },
    );
    const index: TickerIndex = new Map();
    for (const entry of Object.values(payload)) {
      index.set(entry.ticker.toUpperCase(), {
        cik: paddedCik(entry.cik_str),
        name: entry.title,
      });
    }
    tickerCache = { value: index, expiresAt: Date.now() + TICKER_CACHE_TTL_MS };
    return index;
  }).finally(() => {
    tickerRequest = null;
  });

  return tickerRequest;
}

export async function getCikForSymbol(symbolInput: string) {
  const symbol = normalizeSymbol(symbolInput);
  const company = (await loadTickerIndex()).get(symbol);
  if (!company) {
    throw new AppError({
      code: "SEC_UNSUPPORTED_SYMBOL",
      message: "SEC 공시를 제출하는 미국 상장 보통주 심볼을 찾을 수 없습니다.",
      source: "SEC EDGAR",
      retryable: false,
      status: 404,
    });
  }
  return company;
}

async function loadCompanyFacts(cik: string) {
  const cached = companyFactsCache.get(cik);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const pending = companyFactsRequests.get(cik);
  if (pending) return pending;

  const request = withSecRateLimit(async () => {
    const payload = await fetchJson(
      new URL(`companyfacts/CIK${cik}.json`, SEC_DATA_BASE_URL),
      companyFactsSchema,
      {
        source: "SEC EDGAR",
        headers: secHeaders(),
        next: { revalidate: 43_200 },
        timeoutMs: 12_000,
      },
    );
    companyFactsCache.set(cik, {
      value: payload,
      expiresAt: Date.now() + COMPANY_FACTS_CACHE_TTL_MS,
    });
    return payload;
  }).finally(() => {
    companyFactsRequests.delete(cik);
  });

  companyFactsRequests.set(cik, request);
  return request;
}

export async function getSecCompanyFacts(symbolInput: string) {
  const symbol = normalizeSymbol(symbolInput);
  const company = await getCikForSymbol(symbol);
  const payload = await loadCompanyFacts(company.cik);
  return { symbol, cik: company.cik, companyName: company.name, payload };
}

/**
 * Fetches and normalizes SEC data. Price is optional so the SEC route remains
 * independent from Finnhub; callers can recalculate the returned inputs later.
 */
export async function buildFinancials(
  symbolInput: string,
  price: number | null = null,
): Promise<Financials> {
  const { symbol, cik, payload } = await getSecCompanyFacts(symbolInput);
  const normalized = normalizeSecCompanyFacts(payload, symbol, cik);
  const inputs = { ...normalized.inputs, price };
  return {
    ...normalized,
    inputs,
    metrics: calculateInvestmentMetrics(inputs),
  };
}
