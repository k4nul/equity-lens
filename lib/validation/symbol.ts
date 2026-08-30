import { z } from "zod";
import { AppError } from "@/lib/http";

export const symbolSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,10}$/);

export function normalizeSymbol(value: string) {
  const result = symbolSchema.safeParse(value);
  if (!result.success) {
    throw new AppError({
      code: "INVALID_SYMBOL",
      message: "종목 심볼은 영문 대문자, 숫자, 점 또는 하이픈 1~10자로 입력해 주세요.",
      source: "validation",
      retryable: false,
      status: 400,
    });
  }
  return result.data;
}
