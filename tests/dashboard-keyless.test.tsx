// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SWRConfig } from "swr";
import { EquityDashboard } from "@/components/dashboard/equity-dashboard";

const TRADINGVIEW_SCRIPT_URL = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";

function tradingViewScripts() {
  return document.querySelectorAll<HTMLScriptElement>(`script[src="${TRADINGVIEW_SCRIPT_URL}"]`);
}

function tradingViewSymbol() {
  return (JSON.parse(tradingViewScripts().item(0).textContent ?? "") as { symbol: string }).symbol;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState({}, "", "/");
  vi.unstubAllGlobals();
});

function configurationFor(url: string) {
  if (url === "/api/macro") {
    return { code: "CONFIGURATION_REQUIRED", message: "FRED_API_KEY 환경변수 설정이 필요합니다.", source: "configuration", retryable: false };
  }
  if (url.includes("/financials")) {
    return { code: "CONFIGURATION_REQUIRED", message: "SEC_USER_AGENT 환경변수 설정이 필요합니다.", source: "configuration", retryable: false };
  }
  if (url === "/api/macro/news") {
    return { code: "PROVIDER_UNAVAILABLE", message: "Federal Reserve RSS를 가져오지 못했습니다.", source: "Federal Reserve", retryable: true };
  }
  return { code: "CONFIGURATION_REQUIRED", message: "FINNHUB_API_KEY 환경변수 설정이 필요합니다.", source: "configuration", retryable: false };
}

describe("keyless dashboard behavior", () => {
  it("shows exact configuration guidance and keeps symbol navigation usable", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      return {
        ok: false,
        status: 503,
        json: async () => configurationFor(url),
      } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
        <EquityDashboard defaultSymbol="AAPL" pollInterval={15_000} />
      </SWRConfig>,
    );

    expect(tradingViewScripts()).toHaveLength(1);
    expect(tradingViewSymbol()).toBe("AAPL");

    expect((await screen.findAllByText("FINNHUB_API_KEY 환경변수 설정이 필요합니다.")).length).toBeGreaterThan(0);
    expect(await screen.findByText("FRED_API_KEY 환경변수 설정이 필요합니다.")).toBeInTheDocument();
    expect((await screen.findAllByText("SEC_USER_AGENT 환경변수 설정이 필요합니다.")).length).toBeGreaterThan(0);

    const input = screen.getByRole("combobox", { name: "종목 심볼 또는 회사명 검색" });
    fireEvent.change(input, { target: { value: "msft" } });
    fireEvent.submit(input.closest("form")!);

    await waitFor(() => {
      expect(window.location.search).toBe("?symbol=MSFT");
      expect(window.localStorage.getItem("equity-lens:recent-symbols")).toBe('["MSFT"]');
      expect(screen.getByText("현재 MSFT 정보를 표시 중입니다.")).toBeInTheDocument();
      expect(tradingViewScripts()).toHaveLength(1);
      expect(tradingViewSymbol()).toBe("MSFT");
    });

    window.history.replaceState({}, "", "/?symbol=AAPL");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(() => {
      expect(screen.getByText("현재 AAPL 정보를 표시 중입니다.")).toBeInTheDocument();
      expect(tradingViewScripts()).toHaveLength(1);
      expect(tradingViewSymbol()).toBe("AAPL");
    });

    expect(fetchMock.mock.calls.map(([input]) => String(input)).some((url) => url.includes("/chart"))).toBe(false);
  });
});
