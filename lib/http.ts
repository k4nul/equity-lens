import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import type { ApiError } from "@/lib/types";

type AppErrorInput = ApiError & { status: number };

export class AppError extends Error {
  readonly code: string;
  readonly source?: string;
  readonly retryable: boolean;
  readonly status: number;

  constructor(input: AppErrorInput) {
    super(input.message);
    this.name = "AppError";
    this.code = input.code;
    this.source = input.source;
    this.retryable = input.retryable;
    this.status = input.status;
  }

  toJSON(): ApiError {
    return {
      code: this.code,
      message: this.message,
      ...(this.source ? { source: this.source } : {}),
      retryable: this.retryable,
    };
  }
}

type FetchOptions = RequestInit & {
  source: string;
  timeoutMs?: number;
};

function providerStatus(status: number) {
  if (status === 404) return { code: "NOT_FOUND", retryable: false };
  if (status === 429) return { code: "RATE_LIMITED", retryable: true };
  if (status >= 500) return { code: "PROVIDER_UNAVAILABLE", retryable: true };
  return { code: "PROVIDER_REQUEST_FAILED", retryable: false };
}

async function request(url: URL, options: FetchOptions) {
  const { source, timeoutMs = 8_000, ...requestInit } = options;
  let response: Response;
  try {
    response = await fetch(url, {
      ...requestInit,
      signal: requestInit.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new AppError({
      code: timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_UNAVAILABLE",
      message: timedOut ? "외부 데이터 요청 시간이 초과되었습니다." : "외부 데이터 공급자에 연결할 수 없습니다.",
      source,
      retryable: true,
      status: 502,
    });
  }

  if (!response.ok) {
    const normalized = providerStatus(response.status);
    throw new AppError({
      ...normalized,
      message: `외부 데이터 요청에 실패했습니다. (${response.status})`,
      source,
      status: response.status === 404 ? 404 : response.status === 429 ? 429 : 502,
    });
  }
  return response;
}

export async function fetchJson<T>(url: URL, schema: ZodType<T>, options: FetchOptions) {
  const response = await request(url, options);
  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    const timedOut = error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new AppError({
      code: timedOut ? "PROVIDER_TIMEOUT" : "INVALID_PROVIDER_RESPONSE",
      message: timedOut ? "외부 데이터 응답 시간이 초과되었습니다." : "외부 데이터 응답을 해석할 수 없습니다.",
      source: options.source,
      retryable: true,
      status: 502,
    });
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new AppError({
      code: "INVALID_PROVIDER_RESPONSE",
      message: "외부 데이터 응답 형식이 예상과 다릅니다.",
      source: options.source,
      retryable: true,
      status: 502,
    });
  }
  return parsed.data;
}

export async function fetchText(url: URL, options: FetchOptions) {
  const response = await request(url, options);
  try {
    return await response.text();
  } catch (error) {
    const timedOut = error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new AppError({
      code: timedOut ? "PROVIDER_TIMEOUT" : "INVALID_PROVIDER_RESPONSE",
      message: timedOut ? "외부 데이터 응답 시간이 초과되었습니다." : "외부 데이터 응답을 읽을 수 없습니다.",
      source: options.source,
      retryable: true,
      status: 502,
    });
  }
}

export function safeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function apiErrorResponse(error: unknown, source?: string) {
  if (error instanceof AppError) {
    return NextResponse.json(error.toJSON(), { status: error.status });
  }
  const body: ApiError = {
    code: "INTERNAL_ERROR",
    message: "요청을 처리하지 못했습니다.",
    ...(source ? { source } : {}),
    retryable: false,
  };
  return NextResponse.json(body, { status: 500 });
}
