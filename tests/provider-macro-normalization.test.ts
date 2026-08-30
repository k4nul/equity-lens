import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/http";
import {
  cleanFedText,
  FEDERAL_RESERVE_RSS_CACHE_SECONDS,
  FEDERAL_RESERVE_RSS_URL,
  getFederalReserveNews,
  parseFederalReserveRss,
} from "@/lib/providers/federal-reserve-rss";
import {
  FRED_CACHE_SECONDS,
  FRED_SERIES_IDS,
  getMacroSnapshot,
  normalizeFredIndicator,
  normalizeFredSnapshot,
} from "@/lib/providers/fred";
import {
  fredCpiInsufficientFixture,
  fredCpiThirteenMonthFixture,
} from "@/tests/fixtures/fred-cpi";
import {
  fredLatestObservationFixture,
  fredOnlyMissingObservationsFixture,
} from "@/tests/fixtures/fred-latest";
import {
  federalReserveRssFixture,
  malformedFederalReserveRssFixture,
} from "@/tests/fixtures/fed-rss";

const FETCHED_AT = "2026-08-30T12:34:56.000Z";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("FRED normalization", () => {
  it("keeps the required seven fixed series", () => {
    expect(FRED_SERIES_IDS).toEqual([
      "DFEDTARL",
      "DFEDTARU",
      "DFF",
      "CPIAUCSL",
      "UNRATE",
      "A191RL1Q225SBEA",
      "DGS10",
    ]);
  });

  it("skips missing observations and selects the latest dated numeric value", () => {
    const indicator = normalizeFredIndicator(
      "DGS10",
      fredLatestObservationFixture,
      FETCHED_AT,
    );

    expect(indicator).toMatchObject({
      id: "DGS10",
      value: 4.25,
      unit: "%",
      observedAt: "2026-08-28",
      updatedAt: null,
      fetchedAt: FETCHED_AT,
      missingReason: null,
    });
  });

  it("does not turn a FRED dot into a zero", () => {
    const indicator = normalizeFredIndicator(
      "DFF",
      fredOnlyMissingObservationsFixture,
      FETCHED_AT,
    );

    expect(indicator.value).toBeNull();
    expect(indicator.observedAt).toBeNull();
    expect(indicator.missingReason).toContain("관측값");
  });

  it("calculates CPI year-over-year from the same month one year earlier", () => {
    const indicator = normalizeFredIndicator(
      "CPIAUCSL",
      fredCpiThirteenMonthFixture,
      FETCHED_AT,
    );

    expect(indicator.value).toBe(3);
    expect(indicator.observedAt).toBe("2026-01-01");
    expect(indicator.updatedAt).toBeNull();
  });

  it("marks CPI missing when its comparable prior-year observation is absent", () => {
    const indicator = normalizeFredIndicator(
      "CPIAUCSL",
      fredCpiInsufficientFixture,
      FETCHED_AT,
    );

    expect(indicator.value).toBeNull();
    expect(indicator.missingReason).toContain("13개월");
  });

  it("keeps a failed individual series isolated in the snapshot", () => {
    const snapshot = normalizeFredSnapshot(
      { DFF: fredLatestObservationFixture },
      FETCHED_AT,
    );

    expect(snapshot.effectiveRate.value).toBe(4.25);
    expect(snapshot.targetRateLower.value).toBeNull();
    expect(snapshot.targetRateLower.missingReason).toContain("가져오지 못했습니다");
    expect(snapshot.errors).toEqual({});
    expect(snapshot.fetchedAt).toBe(FETCHED_AT);
  });

  it("distinguishes a partial FRED rate limit from an ordinary missing observation", () => {
    const snapshot = normalizeFredSnapshot(
      { DFF: fredLatestObservationFixture },
      FETCHED_AT,
      {
        DGS10: {
          code: "RATE_LIMITED",
          message: "외부 데이터 요청에 실패했습니다. (429)",
          source: "FRED",
          retryable: true,
        },
      },
    );

    expect(snapshot.treasury10Year.value).toBeNull();
    expect(snapshot.treasury10Year.missingReason).toContain("호출 한도");
    expect(snapshot.errors.DGS10?.code).toBe("RATE_LIMITED");
  });

  it("rejects an unexpected provider response shape", () => {
    expect(() =>
      normalizeFredIndicator("UNRATE", { observations: "invalid" }),
    ).toThrowError(AppError);
  });

  it("fetches all series from the fixed FRED endpoint with a one-hour cache", async () => {
    vi.stubEnv("FRED_API_KEY", "fixture-fred-key");
    const requests: Array<{ url: URL; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        requests.push({ url, init });
        const payload =
          url.searchParams.get("series_id") === "CPIAUCSL"
            ? fredCpiThirteenMonthFixture
            : fredLatestObservationFixture;
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }),
    );

    const snapshot = await getMacroSnapshot();

    expect(requests).toHaveLength(7);
    expect(snapshot.cpiYearOverYear.value).toBe(3);
    for (const request of requests) {
      expect(request.url.origin).toBe("https://api.stlouisfed.org");
      expect(request.url.pathname).toBe("/fred/series/observations");
      expect(request.url.searchParams.get("series_id")).toBeTruthy();
      expect(request.url.searchParams.get("file_type")).toBe("json");
      expect(request.init).toMatchObject({
        next: { revalidate: FRED_CACHE_SECONDS },
      });
    }
  });
});

describe("Federal Reserve RSS normalization", () => {
  it("uses only the official fixed monetary-policy feed", () => {
    expect(FEDERAL_RESERVE_RSS_URL).toBe(
      "https://www.federalreserve.gov/feeds/press_monetary.xml",
    );
  });

  it("sorts by publication date, strips HTML, and removes unsafe URLs", () => {
    const items = parseFederalReserveRss(federalReserveRssFixture);

    expect(items).toHaveLength(2);
    expect(items.map((item) => item.id)).toEqual([
      "notice-2026-06-05",
      "notice-2026-06-03",
    ]);
    expect(items[0]).toMatchObject({
      title: "Latest & monetary policy release",
      publishedAt: "2026-06-05T19:30:00.000Z",
      url: "https://www.federalreserve.gov/newsevents/pressreleases/monetary20260605a.htm?ref=rss&source=feed",
    });
    expect(items[0].summary).toBe(
      "The Board issued its latest policy statement & implementation note.",
    );
    expect(items[0].summary).not.toMatch(/[<>]|discardThis/);
  });

  it("normalizes encoded markup to plain readable text", () => {
    expect(cleanFedText("&lt;p&gt;Policy&nbsp;&amp; rates&lt;/p&gt;")).toBe(
      "Policy & rates",
    );
  });

  it("rejects XML that is not an RSS or Atom feed", () => {
    expect(() =>
      parseFederalReserveRss(malformedFederalReserveRssFixture),
    ).toThrowError(AppError);
  });

  it("fetches the official feed with a fifteen-minute cache", async () => {
    const requests: Array<{ url: URL; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        requests.push({ url, init });
        return new Response(federalReserveRssFixture, {
          status: 200,
          headers: { "Content-Type": "application/rss+xml" },
        });
      }),
    );

    const result = await getFederalReserveNews();

    expect(result.items).toHaveLength(2);
    expect(requests).toHaveLength(1);
    expect(requests[0].url.href).toBe(FEDERAL_RESERVE_RSS_URL);
    expect(requests[0].init).toMatchObject({
      next: { revalidate: FEDERAL_RESERVE_RSS_CACHE_SECONDS },
    });
  });
});
