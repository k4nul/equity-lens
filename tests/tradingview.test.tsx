// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TradingViewChart } from "@/components/chart/tradingview-chart";
import {
  buildTradingViewSymbol,
  buildTradingViewSymbolUrl,
  resolveTradingViewExchange,
} from "@/lib/tradingview";

const SCRIPT_URL = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";

function widgetScripts() {
  return document.querySelectorAll<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
}

function widgetConfig() {
  const script = widgetScripts().item(0);
  return JSON.parse(script.textContent ?? "") as Record<string, unknown>;
}

afterEach(() => cleanup());

describe("TradingView symbol helpers", () => {
  it.each([
    ["XNAS", "NASDAQ"],
    [" Nasdaq Global Select Market ", "NASDAQ"],
    ["XNYS", "NYSE"],
    ["New York Stock Exchange", "NYSE"],
    ["NYSE", "NYSE"],
    ["ARCX", "AMEX"],
    ["XASE", "AMEX"],
    ["NYSE Arca", "AMEX"],
    ["NYSE American", "AMEX"],
    ["AMEX", "AMEX"],
    ["American Stock Exchange", "AMEX"],
    ["BATS", "CBOE"],
    ["CBOE BZX", "CBOE"],
    ["BZX", "CBOE"],
    ["OTCM", "OTC"],
    ["OTC Markets", "OTC"],
  ])("maps %s to %s", (exchange, expected) => {
    expect(resolveTradingViewExchange(exchange)).toBe(expected);
  });

  it.each([null, undefined, "", "  ", "UNKNOWN EXCHANGE"])("falls back for an unknown exchange: %s", (exchange) => {
    expect(resolveTradingViewExchange(exchange)).toBeNull();
  });

  it.each([
    ["aapl", "NASDAQ", "NASDAQ:AAPL"],
    ["JPM", "New York Stock Exchange", "NYSE:JPM"],
    ["SPY", "NYSE Arca", "AMEX:SPY"],
    [" tsla ", "XNAS", "NASDAQ:TSLA"],
    ["AAPL", null, "AAPL"],
    ["BRK.B", "XNYS", "NYSE:BRK.B"],
  ])("builds a TradingView symbol for %s", (symbol, exchange, expected) => {
    expect(buildTradingViewSymbol(symbol, exchange)).toBe(expected);
  });

  it("rejects invalid tickers instead of placing them in widget configuration", () => {
    expect(() => buildTradingViewSymbol("AAPL<script>", "NASDAQ")).toThrow(RangeError);
    expect(() => buildTradingViewSymbol("https://evil.example", null)).toThrow(RangeError);
  });

  it("always builds symbol links on the fixed TradingView HTTPS origin", () => {
    const url = new URL(buildTradingViewSymbolUrl("NYSE:BRK.B"));
    expect(url.protocol).toBe("https:");
    expect(url.host).toBe("www.tradingview.com");
    expect(url.pathname).toBe("/symbols/NYSE-BRK.B/");
    expect(() => buildTradingViewSymbolUrl("https://evil.example/AAPL")).toThrow(RangeError);
    expect(() => buildTradingViewSymbolUrl("EVIL:AAPL")).toThrow(RangeError);
  });
});

describe("TradingView chart widget", () => {
  it("adds exactly one official script in React Strict Mode with the locked configuration", () => {
    render(
      <StrictMode>
        <TradingViewChart symbol="AAPL" exchange="NASDAQ" />
      </StrictMode>,
    );

    expect(widgetScripts()).toHaveLength(1);
    expect(widgetConfig()).toMatchObject({
      autosize: true,
      symbol: "NASDAQ:AAPL",
      interval: "D",
      timezone: "exchange",
      theme: "light",
      style: "1",
      locale: "ko",
      withdateranges: true,
      hide_top_toolbar: false,
      hide_side_toolbar: true,
      hide_legend: false,
      hide_volume: false,
      allow_symbol_change: false,
      save_image: false,
      calendar: false,
      details: false,
      hotlist: false,
      support_host: "https://www.tradingview.com",
    });
  });

  it("does not include a TradingView API key or token in the widget configuration", () => {
    render(<TradingViewChart symbol="AAPL" exchange="NASDAQ" />);
    const serialized = JSON.stringify(widgetConfig()).toLowerCase();
    expect(serialized).not.toContain("api_key");
    expect(serialized).not.toContain("apikey");
    expect(serialized).not.toContain("token");
  });

  it("replaces the prior widget script when the symbol changes", () => {
    const { rerender } = render(<TradingViewChart symbol="AAPL" exchange="NASDAQ" />);
    const firstScript = widgetScripts().item(0);

    rerender(<TradingViewChart symbol="MSFT" exchange="XNAS" />);

    expect(firstScript.isConnected).toBe(false);
    expect(widgetScripts()).toHaveLength(1);
    expect(widgetConfig().symbol).toBe("NASDAQ:MSFT");
  });

  it("removes the script when unmounted", () => {
    const { unmount } = render(<TradingViewChart symbol="AAPL" exchange="NASDAQ" />);
    expect(widgetScripts()).toHaveLength(1);
    unmount();
    expect(widgetScripts()).toHaveLength(0);
  });

  it("shows a direct fallback link when the external script fails", () => {
    render(<TradingViewChart symbol="BRK.B" exchange="XNYS" />);
    fireEvent.error(widgetScripts().item(0));

    const alert = screen.getByRole("alert");
    const fallback = screen.getByRole("link", { name: "TradingView에서 직접 열기" });
    expect(alert).toHaveTextContent("TradingView 차트를 불러오지 못했습니다.");
    expect(fallback).toHaveAttribute("href", "https://www.tradingview.com/symbols/NYSE-BRK.B/");
    expect(fallback).toHaveAttribute("target", "_blank");
    expect(fallback).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(fallback).toHaveAttribute("rel", expect.stringContaining("nofollow"));
  });

  it("provides an accessible symbol description and visible attribution link", () => {
    render(<TradingViewChart symbol="AAPL" exchange={null} />);

    expect(screen.getByRole("region", { name: "AAPL TradingView 대화형 주가 차트" })).toBeInTheDocument();
    const attribution = screen.getByRole("link", { name: "AAPL 차트" });
    expect(attribution).toHaveAttribute("href", "https://www.tradingview.com/symbols/AAPL/");
    expect(attribution).toHaveAttribute("target", "_blank");
    expect(attribution).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(attribution).toHaveAttribute("rel", expect.stringContaining("nofollow"));
    expect(screen.getByText(/시세의 실시간 또는 지연 여부/)).toBeVisible();
    expect(screen.getByText(/공급자, 가격 및 시각이 다를 수 있습니다/)).toBeVisible();
  });
});
