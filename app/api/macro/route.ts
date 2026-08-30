import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/http";
import { getMacroSnapshot } from "@/lib/providers/fred";

export const revalidate = 3_600;

export async function GET() {
  try {
    return NextResponse.json(await getMacroSnapshot());
  } catch (error) {
    return apiErrorResponse(error, "FRED");
  }
}
