import type { ReactNode } from "react";

export type DashboardError = {
  code?: string;
  message?: string;
  source?: string;
  retryable?: boolean;
};

export class DashboardRequestError extends Error {
  readonly info: DashboardError;

  constructor(info: DashboardError) {
    super(info.message || "데이터를 불러오지 못했습니다.");
    this.name = "DashboardRequestError";
    this.info = info;
  }
}

export async function dashboardFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const payload = (await response.json()) as T | DashboardError;
  if (!response.ok) throw new DashboardRequestError(payload as DashboardError);
  return payload as T;
}

export function InlineState({
  error,
  loading,
  empty,
  children,
}: {
  error?: Error;
  loading: boolean;
  empty?: boolean;
  children: ReactNode;
}) {
  if (loading) {
    return <div className="skeleton-block" role="status" aria-label="데이터 불러오는 중" />;
  }
  if (error) {
    const message =
      error instanceof DashboardRequestError ? error.info.message || error.message : error.message;
    const configuration =
      error instanceof DashboardRequestError && error.info.code === "CONFIGURATION_REQUIRED";
    const rateLimited =
      error instanceof DashboardRequestError && error.info.code === "RATE_LIMITED";
    const invalidSymbol =
      error instanceof DashboardRequestError && ["INVALID_SYMBOL", "SYMBOL_NOT_FOUND"].includes(error.info.code || "");
    const secUnsupported =
      error instanceof DashboardRequestError && error.info.code === "SEC_UNSUPPORTED_SYMBOL";
    const title = configuration
      ? "환경변수 설정 필요"
      : rateLimited
        ? "API 호출 한도 도달"
        : invalidSymbol
          ? "종목 심볼 확인 필요"
          : secUnsupported
            ? "SEC 미지원 종목"
            : "일부 데이터를 표시할 수 없음";
    return (
      <div className={`inline-state ${configuration ? "configuration" : "error"}`} role="status">
        <strong>{title}</strong>
        <span>{message}</span>
      </div>
    );
  }
  if (empty) {
    return (
      <div className="inline-state empty" role="status">
        <strong>표시할 데이터가 없습니다.</strong>
        <span>미국 상장·SEC 제출 보통주인지 확인하거나 잠시 뒤 다시 시도해 주세요.</span>
      </div>
    );
  }
  return children;
}
