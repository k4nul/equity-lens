import { NextResponse } from "next/server";
import { apiErrorResponse, AppError } from "@/lib/http";
import { getChart } from "@/lib/providers/finnhub";
import { CHART_RANGES, type ChartRange } from "@/lib/types";
import { normalizeSymbol } from "@/lib/validation/symbol";

type Context = { params: Promise<{ symbol: string }> };

export async function GET(request: Request, context: Context) {
  try {
    const symbol = normalizeSymbol((await context.params).symbol);
    const requestedRange = new URL(request.url).searchParams.get("range")?.toUpperCase() ?? "1D";
    if (!CHART_RANGES.includes(requestedRange as ChartRange)) {
      throw new AppError({
        code: "INVALID_CHART_RANGE",
        message: "지원하지 않는 차트 기간입니다.",
        source: "validation",
        retryable: false,
        status: 400,
      });
    }
    const data = await getChart(symbol, requestedRange as ChartRange);
    const shortRange = requestedRange === "1D" || requestedRange === "5D";
    return NextResponse.json(data, {
      headers: { "Cache-Control": `public, s-maxage=${shortRange ? 30 : 900}, stale-while-revalidate=60` },
    });
  } catch (error) {
    return apiErrorResponse(error, "Finnhub");
  }
}
