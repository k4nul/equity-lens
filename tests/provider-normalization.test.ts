import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/http";
import {
  getQuote,
  normalizeFinnhubCandles,
  normalizeFinnhubNews,
  normalizeFinnhubQuote,
} from "@/lib/providers/finnhub";
import { finnhubNewsFixture, finnhubQuoteFixture } from "@/tests/fixtures/finnhub";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Finnhub normalization", () => {
  it("maps a quote into the internal domain model", () => {
    const quote = normalizeFinnhubQuote("AAPL", finnhubQuoteFixture, "2026-08-30T00:00:00.000Z");
    expect(quote).toMatchObject({
      symbol: "AAPL",
      current: 190.5,
      change: 2.5,
      open: 188,
      previousClose: 188,
      fetchedAt: "2026-08-30T00:00:00.000Z",
    });
    expect(quote.providerTimestamp).toBe(new Date(finnhubQuoteFixture.t * 1_000).toISOString());
  });

  it("sorts news newest first, strips HTML, and rejects unsafe URLs", () => {
    const news = normalizeFinnhubNews(finnhubNewsFixture);
    expect(news.map((item) => item.headline)).toEqual(["Newest story", "Older story"]);
    expect(news[0].summary).toBe("Newest summary.");
    expect(news[1].summary).toBe("Older & safe summary.");
    expect(news[1].imageUrl).toBeNull();
  });

  it("limits a provider summary to the first two sentences", () => {
    const [article] = normalizeFinnhubNews([
      {
        datetime: 1_726_000_000,
        headline: "Three sentence story",
        id: 4,
        source: "Wire",
        summary: "First sentence. Second sentence! Third sentence should not appear.",
        url: "https://example.com/three-sentences",
      },
    ]);

    expect(article.summary).toBe("First sentence. Second sentence!");
  });

  it("maps Finnhub's zero quote response to an invalid-symbol error", async () => {
    vi.stubEnv("FINNHUB_API_KEY", "fixture-key");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ c: 0, d: null, dp: null, h: 0, l: 0, o: 0, pc: 0, t: 0 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })),
    );

    await expect(getQuote("UNKNOWN")).rejects.toMatchObject({
      code: "SYMBOL_NOT_FOUND",
      status: 404,
    } satisfies Partial<AppError>);
  });

  it("rejects inconsistent candle arrays instead of inventing values", () => {
    expect(normalizeFinnhubCandles({ s: "ok", t: [1], o: [], h: [1], l: [1], c: [1], v: [1] })).toEqual([]);
    expect(normalizeFinnhubCandles({ s: "no_data" })).toEqual([]);
  });
});
