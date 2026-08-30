import { z } from "zod";
import { getFinnhubApiKey } from "@/lib/env";
import { AppError, fetchJson, safeHttpUrl } from "@/lib/http";
import type {
  Candle,
  ChartRange,
  ChartSeries,
  CompanyProfile,
  MarketState,
  NewsArticle,
  Quote,
  StockSearchResult,
} from "@/lib/types";

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1/";

const stockSymbolsSchema = z.array(
  z.object({
    description: z.string().default(""),
    displaySymbol: z.string().optional(),
    mic: z.string().optional(),
    symbol: z.string(),
    type: z.string().optional(),
  }),
);

const profileSchema = z.object({
  country: z.string().optional(),
  currency: z.string().optional(),
  exchange: z.string().optional(),
  finnhubIndustry: z.string().optional(),
  logo: z.string().optional(),
  name: z.string(),
  ticker: z.string(),
  weburl: z.string().optional(),
});

const quoteSchema = z.object({
  c: z.number(),
  d: z.number().nullable().optional(),
  dp: z.number().nullable().optional(),
  h: z.number(),
  l: z.number(),
  o: z.number(),
  pc: z.number(),
  t: z.number().int().nonnegative(),
});

const marketStatusSchema = z.object({
  exchange: z.string().default("US"),
  holiday: z.string().nullable().optional(),
  isOpen: z.boolean(),
  session: z.string().nullable().optional(),
  t: z.number().int().nonnegative().optional(),
});

const candleSchema = z.object({
  c: z.array(z.number()).optional(),
  h: z.array(z.number()).optional(),
  l: z.array(z.number()).optional(),
  o: z.array(z.number()).optional(),
  s: z.string(),
  t: z.array(z.number().int()).optional(),
  v: z.array(z.number()).optional(),
});

const newsSchema = z.array(
  z.object({
    datetime: z.number().int().nonnegative(),
    headline: z.string(),
    id: z.number().or(z.string()),
    image: z.string().optional(),
    source: z.string().default("Finnhub"),
    summary: z.string().optional(),
    url: z.string(),
  }),
);

function finnhubUrl(path: string, params: Record<string, string>) {
  const url = new URL(path.replace(/^\//, ""), FINNHUB_BASE_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set("token", getFinnhubApiKey());
  return url;
}

function cleanText(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function conciseSummary(summary: string | undefined, headline: string) {
  const cleaned = cleanText(summary ?? "");
  const fallback = `${cleanText(headline)} 관련 소식입니다. 원문에서 세부 내용을 확인해 주세요.`;
  const text = cleaned || fallback;
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/g);
  const excerpt = sentences?.slice(0, 2).join(" ").replace(/\s+/g, " ").trim() || text;
  return excerpt.length > 240 ? `${excerpt.slice(0, 237).trimEnd()}…` : excerpt;
}

export async function searchStocks(query: string): Promise<StockSearchResult[]> {
  const normalizedQuery = query.trim().toUpperCase();
  const payload = await fetchJson(
    finnhubUrl("stock/symbol", { exchange: "US" }),
    stockSymbolsSchema,
    { source: "Finnhub", next: { revalidate: 86_400 } },
  );
  return payload
    .filter((item) => Boolean(item.type && /common stock|ordinary share/i.test(item.type)))
    .filter((item) => {
      const symbol = (item.displaySymbol || item.symbol).toUpperCase();
      return symbol.includes(normalizedQuery) || item.description.toUpperCase().includes(normalizedQuery);
    })
    .map((item) => ({
      symbol: (item.displaySymbol || item.symbol).toUpperCase(),
      name: item.description || item.symbol,
      exchange: item.mic || "거래소 확인 불가",
      type: item.type!,
    }))
    .filter((item) => /^[A-Z0-9.-]{1,10}$/.test(item.symbol))
    .slice(0, 12);
}

export async function getCompanyProfile(symbol: string): Promise<CompanyProfile> {
  const payload = await fetchJson(
    finnhubUrl("stock/profile2", { symbol }),
    profileSchema,
    { source: "Finnhub", next: { revalidate: 86_400 } },
  );
  return {
    symbol: payload.ticker.toUpperCase(),
    name: payload.name,
    exchange: payload.exchange?.trim() || null,
    industry: payload.finnhubIndustry || null,
    currency: payload.currency && /^[A-Z]{3}$/i.test(payload.currency) ? payload.currency.toUpperCase() : null,
    country: payload.country || null,
    logoUrl: safeHttpUrl(payload.logo),
    webUrl: safeHttpUrl(payload.weburl),
  };
}

export function normalizeFinnhubQuote(
  symbol: string,
  payload: z.infer<typeof quoteSchema>,
  fetchedAt = new Date().toISOString(),
): Quote {
  return {
    symbol,
    current: payload.c,
    change: payload.d ?? null,
    changePercent: payload.dp ?? null,
    open: payload.o,
    high: payload.h,
    low: payload.l,
    previousClose: payload.pc,
    providerTimestamp: new Date(payload.t * 1_000).toISOString(),
    fetchedAt,
  };
}

export async function getQuote(symbol: string): Promise<Quote> {
  const payload = await fetchJson(finnhubUrl("quote", { symbol }), quoteSchema, {
    source: "Finnhub",
    cache: "no-store",
  });
  if (payload.c <= 0) {
    throw new AppError({
      code: "SYMBOL_NOT_FOUND",
      message: "현재가를 찾을 수 없습니다. 미국 상장 보통주 심볼인지 확인해 주세요.",
      source: "Finnhub",
      retryable: false,
      status: 404,
    });
  }
  return normalizeFinnhubQuote(symbol, payload);
}

export async function getMarketStatus(): Promise<MarketState> {
  const payload = await fetchJson(
    finnhubUrl("stock/market-status", { exchange: "US" }),
    marketStatusSchema,
    { source: "Finnhub", cache: "no-store" },
  );
  return {
    exchange: payload.exchange,
    isOpen: payload.isOpen,
    session: payload.session || null,
    holiday: payload.holiday || null,
    providerTimestamp: payload.t ? new Date(payload.t * 1_000).toISOString() : null,
  };
}

const rangeSettings: Record<ChartRange, { seconds: number; resolution: ChartSeries["resolution"]; revalidate: number }> = {
  "1D": { seconds: 7 * 86_400, resolution: "5", revalidate: 30 },
  "5D": { seconds: 12 * 86_400, resolution: "15", revalidate: 60 },
  "1M": { seconds: 45 * 86_400, resolution: "60", revalidate: 900 },
  "6M": { seconds: 183 * 86_400, resolution: "D", revalidate: 900 },
  "1Y": { seconds: 366 * 86_400, resolution: "D", revalidate: 1_800 },
  "5Y": { seconds: 5 * 366 * 86_400, resolution: "W", revalidate: 3_600 },
};

export function normalizeFinnhubCandles(
  payload: z.infer<typeof candleSchema>,
): Candle[] {
  if (payload.s !== "ok") return [];
  const arrays = [payload.o, payload.h, payload.l, payload.c, payload.v, payload.t];
  if (arrays.some((value) => !value)) return [];
  const [open, high, low, close, volume, time] = arrays as number[][];
  const length = time.length;
  if ([open, high, low, close, volume].some((values) => values.length !== length)) return [];
  return time
    .map((timestamp, index) => ({
      time: timestamp,
      open: open[index],
      high: high[index],
      low: low[index],
      close: close[index],
      volume: volume[index],
    }))
    .filter((candle) => Object.values(candle).every(Number.isFinite))
    .sort((a, b) => a.time - b.time);
}

export async function getChart(symbol: string, range: ChartRange): Promise<ChartSeries> {
  const settings = rangeSettings[range];
  const now = Math.floor(Date.now() / 1_000);
  const cacheBucket = settings.revalidate;
  const cacheStableEnd = Math.floor(now / cacheBucket) * cacheBucket;
  const payload = await fetchJson(
    finnhubUrl("stock/candle", {
      symbol,
      resolution: settings.resolution,
      from: String(cacheStableEnd - settings.seconds),
      to: String(cacheStableEnd),
    }),
    candleSchema,
    { source: "Finnhub", next: { revalidate: settings.revalidate } },
  );
  let candles = normalizeFinnhubCandles(payload);
  if (range === "1D" || range === "5D") {
    const tradingDays = [...new Set(candles.map((item) => new Date(item.time * 1_000).toISOString().slice(0, 10)))];
    const includedDays = new Set(tradingDays.slice(range === "1D" ? -1 : -5));
    candles = candles.filter((item) => includedDays.has(new Date(item.time * 1_000).toISOString().slice(0, 10)));
  } else if (range === "1M") {
    const cutoff = cacheStableEnd - 31 * 86_400;
    candles = candles.filter((item) => item.time >= cutoff);
  }
  if (candles.length === 0) {
    throw new AppError({
      code: "CHART_DATA_UNAVAILABLE",
      message: "선택한 기간의 주가 데이터를 찾을 수 없습니다.",
      source: "Finnhub",
      retryable: false,
      status: 404,
    });
  }
  return { symbol, range, resolution: settings.resolution, candles, fetchedAt: new Date().toISOString() };
}

export function normalizeFinnhubNews(
  payload: z.infer<typeof newsSchema>,
): NewsArticle[] {
  return payload
    .map((item) => {
      const url = safeHttpUrl(item.url);
      if (!url) return null;
      return {
        id: String(item.id),
        headline: cleanText(item.headline),
        source: cleanText(item.source) || "Finnhub",
        publishedAt: new Date(item.datetime * 1_000).toISOString(),
        url,
        summary: conciseSummary(item.summary, item.headline),
        imageUrl: safeHttpUrl(item.image),
      } satisfies NewsArticle;
    })
    .filter((item): item is NewsArticle => item !== null && Boolean(item.headline))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export async function getCompanyNews(symbol: string): Promise<NewsArticle[]> {
  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 45);
  const payload = await fetchJson(
    finnhubUrl("company-news", {
      symbol,
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
    }),
    newsSchema,
    { source: "Finnhub", next: { revalidate: 300 } },
  );
  return normalizeFinnhubNews(payload).slice(0, 20);
}
