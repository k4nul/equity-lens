import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/http";
import { getFederalReserveNews } from "@/lib/providers/federal-reserve-rss";

export const revalidate = 900;

export async function GET() {
  try {
    return NextResponse.json(await getFederalReserveNews());
  } catch (error) {
    return apiErrorResponse(error, "Federal Reserve");
  }
}
