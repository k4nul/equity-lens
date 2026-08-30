import { NextResponse } from "next/server";
import { apiErrorResponse, AppError } from "@/lib/http";
import { getCompanyProfile, getMarketStatus, getQuote } from "@/lib/providers/finnhub";
import { normalizeSymbol } from "@/lib/validation/symbol";

type Context = { params: Promise<{ symbol: string }> };

function publicError(error: unknown) {
  return error instanceof AppError
    ? error.toJSON()
    : { code: "PROVIDER_UNAVAILABLE", message: "일부 데이터를 가져오지 못했습니다.", source: "Finnhub", retryable: true };
}

export async function GET(_request: Request, context: Context) {
  try {
    const symbol = normalizeSymbol((await context.params).symbol);
    const [profile, quote, market] = await Promise.allSettled([
      getCompanyProfile(symbol),
      getQuote(symbol),
      getMarketStatus(),
    ]);
    if (profile.status === "rejected" && quote.status === "rejected" && market.status === "rejected") {
      throw profile.reason;
    }
    return NextResponse.json(
      {
        symbol,
        profile: profile.status === "fulfilled" ? profile.value : null,
        quote: quote.status === "fulfilled" ? quote.value : null,
        market: market.status === "fulfilled" ? market.value : null,
        errors: {
          ...(profile.status === "rejected" ? { profile: publicError(profile.reason) } : {}),
          ...(quote.status === "rejected" ? { quote: publicError(quote.reason) } : {}),
          ...(market.status === "rejected" ? { market: publicError(market.reason) } : {}),
        },
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error, "Finnhub");
  }
}
