"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  createChart,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle, Quote } from "@/lib/types";

type Props = {
  symbol: string;
  candles: Candle[];
  quote: Quote | null;
  currency: string | null;
};

export function StockChart({ symbol, candles, quote, currency }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lastCandleRef = useRef<Candle | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = createChart(container, {
      width: container.clientWidth,
      height: 410,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#59635f",
        attributionLogo: false,
      },
      grid: { vertLines: { color: "#eef2ef" }, horzLines: { color: "#eef2ef" } },
      rightPriceScale: { borderColor: "#d8ded9" },
      timeScale: { borderColor: "#d8ded9", timeVisible: true, secondsVisible: false },
      localization: { priceFormatter: (price: number) => `${price.toLocaleString("ko-KR")}${currency ? ` ${currency}` : ""}` },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#0f766e",
      downColor: "#b45309",
      borderUpColor: "#0f766e",
      borderDownColor: "#b45309",
      wickUpColor: "#0f766e",
      wickDownColor: "#b45309",
    });
    const normalized = candles.map((item) => ({ ...item, time: item.time as UTCTimestamp }));
    series.setData(normalized);
    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    volumeSeries.setData(candles.map((item) => ({
      time: item.time as UTCTimestamp,
      value: item.volume,
      color: item.close >= item.open ? "rgba(15, 118, 110, 0.34)" : "rgba(180, 83, 9, 0.34)",
    })));
    seriesRef.current = series;
    lastCandleRef.current = candles.at(-1) ?? null;
    chart.timeScale().fitContent();

    const observer = new ResizeObserver(([entry]) => {
      chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      seriesRef.current = null;
      chart.remove();
    };
  }, [candles, currency]);

  useEffect(() => {
    const series = seriesRef.current;
    const last = lastCandleRef.current;
    if (!series || !last || !quote || quote.symbol !== symbol) return;
    const updated = {
      ...last,
      close: quote.current,
      high: Math.max(last.high, quote.current),
      low: Math.min(last.low, quote.current),
      time: last.time as UTCTimestamp,
    };
    series.update(updated);
    lastCandleRef.current = updated;
  }, [quote, symbol]);

  return (
    <div className="chart-wrap">
      <div
        ref={containerRef}
        className="chart-canvas"
        role="img"
        aria-label={`${symbol} 선택 기간 OHLCV 주가 차트. 최신 종가 ${candles.at(-1)?.close ?? "확인 불가"}${currency ? ` ${currency}` : " (통화 확인 불가)"}, 최신 거래량 ${candles.at(-1)?.volume ?? "확인 불가"}`}
      />
      <p className="chart-attribution">
        차트 제공: {" "}
        <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">
          TradingView Lightweight Charts
        </a>
      </p>
    </div>
  );
}
