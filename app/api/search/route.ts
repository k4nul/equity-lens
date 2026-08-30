import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, AppError } from "@/lib/http";
import { searchStocks } from "@/lib/providers/finnhub";

const querySchema = z.string().trim().min(1).max(64);

export async function GET(request: Request) {
  try {
    const query = querySchema.safeParse(new URL(request.url).searchParams.get("q"));
    if (!query.success) {
      throw new AppError({
        code: "INVALID_QUERY",
        message: "검색어를 1~64자로 입력해 주세요.",
        source: "validation",
        retryable: false,
        status: 400,
      });
    }
    return NextResponse.json(
      { query: query.data.trim(), results: await searchStocks(query.data), fetchedAt: new Date().toISOString() },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600" } },
    );
  } catch (error) {
    return apiErrorResponse(error, "Finnhub");
  }
}
