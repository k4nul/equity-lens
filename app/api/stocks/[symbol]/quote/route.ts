import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/http";
import { getMarketStatus, getQuote } from "@/lib/providers/finnhub";
import { normalizeSymbol } from "@/lib/validation/symbol";

type Context = { params: Promise<{ symbol: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const symbol = normalizeSymbol((await context.params).symbol);
    const [quoteResult, marketResult] = await Promise.allSettled([getQuote(symbol), getMarketStatus()]);
    if (quoteResult.status === "rejected") throw quoteResult.reason;
    return NextResponse.json(
      {
        quote: quoteResult.value,
        market: marketResult.status === "fulfilled" ? marketResult.value : null,
        marketStatusUnavailable: marketResult.status === "rejected",
        fetchedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error, "Finnhub");
  }
}
