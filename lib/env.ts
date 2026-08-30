import { z } from "zod";
import { AppError } from "@/lib/http";

const requiredSecret = z.string().trim().min(1);

function requiredVariable(name: "FINNHUB_API_KEY" | "FRED_API_KEY" | "SEC_USER_AGENT") {
  const result = requiredSecret.safeParse(process.env[name]);
  if (!result.success) configurationRequired(name);
  return result.data;
}

function configurationRequired(name: "FINNHUB_API_KEY" | "FRED_API_KEY" | "SEC_USER_AGENT", message?: string): never {
  throw new AppError({
    code: "CONFIGURATION_REQUIRED",
    message: message || `${name} 환경변수 설정이 필요합니다.`,
    source: "configuration",
    retryable: false,
    status: 503,
  });
}

export function getFinnhubApiKey() {
  return requiredVariable("FINNHUB_API_KEY");
}

export function getFredApiKey() {
  return requiredVariable("FRED_API_KEY");
}

export function getSecUserAgent() {
  const value = requiredVariable("SEC_USER_AGENT");
  const hasContact = /[^\s@]+@[^\s@]+\.[^\s@]+/.test(value);
  if (!hasContact || /your-email@example\.com/i.test(value)) {
    configurationRequired(
      "SEC_USER_AGENT",
      "SEC_USER_AGENT 환경변수에 애플리케이션명과 실제 연락처 이메일을 설정해 주세요.",
    );
  }
  return value;
}

export function getDefaultSymbol() {
  const configured = process.env.NEXT_PUBLIC_DEFAULT_SYMBOL?.trim().toUpperCase();
  return configured && /^[A-Z0-9.-]{1,10}$/.test(configured) ? configured : "AAPL";
}

export function getQuotePollInterval() {
  const parsed = Number(process.env.NEXT_PUBLIC_QUOTE_POLL_INTERVAL_MS);
  return Number.isFinite(parsed) && parsed >= 5_000 ? parsed : 15_000;
}
