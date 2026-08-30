import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/http";
import { buildFinancials } from "@/lib/providers/sec";
import { normalizeSymbol } from "@/lib/validation/symbol";

type Context = { params: Promise<{ symbol: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const symbol = normalizeSymbol((await context.params).symbol);
    const financials = await buildFinancials(symbol);
    return NextResponse.json(financials, {
      headers: {
        "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    return apiErrorResponse(error, "SEC EDGAR");
  }
}
