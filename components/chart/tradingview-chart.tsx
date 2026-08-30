"use client";

import { useEffect, useRef, useState } from "react";
import { buildTradingViewSymbol, buildTradingViewSymbolUrl } from "@/lib/tradingview";

const TRADINGVIEW_SCRIPT_URL = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";

type Props = {
  symbol: string;
  exchange: string | null;
};

export function TradingViewChart({ symbol, exchange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);
  const [failedSymbol, setFailedSymbol] = useState<string | null>(null);
  const tradingViewSymbol = buildTradingViewSymbol(symbol, exchange);
  const tradingViewUrl = buildTradingViewSymbolUrl(tradingViewSymbol);
  const loadFailed = failedSymbol === tradingViewSymbol;

  useEffect(() => {
    const container = containerRef.current;
    const widget = widgetRef.current;
    if (!container || !widget) return;

    let active = true;
    widget.replaceChildren();

    const script = document.createElement("script");
    script.src = TRADINGVIEW_SCRIPT_URL;
    script.type = "text/javascript";
    script.async = true;
    script.dataset.equityLensTradingView = tradingViewSymbol;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol: tradingViewSymbol,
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
    script.onerror = () => {
      if (active) setFailedSymbol(tradingViewSymbol);
    };
    container.appendChild(script);

    return () => {
      active = false;
      script.onerror = null;
      script.remove();
      widget.replaceChildren();
    };
  }, [tradingViewSymbol]);

  return (
    <div className="tradingview-chart">
      <div
        ref={containerRef}
        className="tradingview-widget-container"
        role="region"
        aria-label={`${tradingViewSymbol} TradingView 대화형 주가 차트`}
      >
        <div ref={widgetRef} className="tradingview-widget-container__widget" />
        <div className="tradingview-widget-copyright">
          <a href={tradingViewUrl} target="_blank" rel="noopener nofollow">
            <span className="blue-text">{symbol} 차트</span>
          </a>
          <span> by TradingView</span>
        </div>
      </div>
      {loadFailed ? (
        <div className="inline-warning tradingview-error" role="alert">
          TradingView 차트를 불러오지 못했습니다. {" "}
          <a href={tradingViewUrl} target="_blank" rel="noopener nofollow">TradingView에서 직접 열기</a>
        </div>
      ) : null}
      <p className="chart-disclosure">
        차트 제공: TradingView. 시세의 실시간 또는 지연 여부는 거래소와 TradingView 정책을 따릅니다.
      </p>
      <p className="chart-disclosure">
        TradingView 차트와 현재가 카드(Finnhub)·투자지표(SEC)는 공급자, 가격 및 시각이 다를 수 있습니다.
      </p>
    </div>
  );
}
