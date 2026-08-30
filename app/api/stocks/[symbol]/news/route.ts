import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/http";
import { getCompanyNews } from "@/lib/providers/finnhub";
import { normalizeSymbol } from "@/lib/validation/symbol";

type Context = { params: Promise<{ symbol: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const symbol = normalizeSymbol((await context.params).symbol);
    return NextResponse.json(
      { symbol, items: await getCompanyNews(symbol), fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60" } },
    );
  } catch (error) {
    return apiErrorResponse(error, "Finnhub");
  }
}
