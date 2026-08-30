const SYMBOL_PATTERN = /^[A-Z0-9.-]{1,10}$/;
const TRADINGVIEW_ORIGIN = "https://www.tradingview.com";
const TRADINGVIEW_EXCHANGES = new Set(["NASDAQ", "NYSE", "AMEX", "CBOE", "OTC"]);

function normalizeTicker(symbol: string) {
  const ticker = symbol.trim().toUpperCase();
  if (!SYMBOL_PATTERN.test(ticker)) {
    throw new RangeError("TradingView 종목 심볼 형식이 올바르지 않습니다.");
  }
  return ticker;
}

export function resolveTradingViewExchange(exchange: string | null | undefined): string | null {
  const normalized = exchange?.trim().toUpperCase().replace(/\s+/g, " ");
  if (!normalized) return null;

  if (
    normalized === "ARCX" ||
    normalized === "XASE" ||
    normalized.includes("NYSE ARCA") ||
    normalized.includes("NYSE AMERICAN") ||
    normalized === "AMEX" ||
    normalized.includes("AMERICAN STOCK EXCHANGE")
  ) {
    return "AMEX";
  }
  if (normalized === "XNAS" || normalized.includes("NASDAQ")) return "NASDAQ";
  if (
    normalized === "XNYS" ||
    normalized === "NYSE" ||
    normalized.includes("NEW YORK STOCK EXCHANGE") ||
    normalized.includes("NYSE")
  ) {
    return "NYSE";
  }
  if (normalized.includes("BATS") || normalized.includes("CBOE") || normalized.includes("BZX")) {
    return "CBOE";
  }
  if (normalized.includes("OTCM") || normalized.includes("OTC")) return "OTC";
  return null;
}

export function buildTradingViewSymbol(symbol: string, exchange: string | null | undefined): string {
  const ticker = normalizeTicker(symbol);
  const tradingViewExchange = resolveTradingViewExchange(exchange);
  return tradingViewExchange ? `${tradingViewExchange}:${ticker}` : ticker;
}

export function buildTradingViewSymbolUrl(tradingViewSymbol: string): string {
  const parts = tradingViewSymbol.trim().toUpperCase().split(":");
  if (parts.length > 2) throw new RangeError("TradingView 종목 식별자 형식이 올바르지 않습니다.");

  const ticker = normalizeTicker(parts.at(-1) ?? "");
  const exchange = parts.length === 2 ? parts[0] : null;
  if (exchange && !TRADINGVIEW_EXCHANGES.has(exchange)) {
    throw new RangeError("지원하지 않는 TradingView 거래소 식별자입니다.");
  }

  const pathSymbol = exchange ? `${exchange}-${ticker}` : ticker;
  return new URL(`/symbols/${encodeURIComponent(pathSymbol)}/`, TRADINGVIEW_ORIGIN).toString();
}
