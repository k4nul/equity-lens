export function formatPrice(value: number | null | undefined, currency?: string | null) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/M";
  if (!currency) return value.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency,
    minimumFractionDigits: value >= 100 ? 2 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompact(value: number | null | undefined, unit = "") {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/M";
  return `${new Intl.NumberFormat("ko-KR", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value)}${unit}`;
}

export function formatDecimal(value: number | null | undefined, suffix = "", digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/M";
  return `${value.toLocaleString("ko-KR", { maximumFractionDigits: digits })}${suffix}`;
}

export function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/M";
  return `${(value * 100).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}%`;
}

export function formatDate(value: string | null | undefined, includeTime = false) {
  if (!value) return "확인 불가";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "확인 불가";
  if (dateOnly && (
    date.getFullYear() !== Number(dateOnly[1])
    || date.getMonth() !== Number(dateOnly[2]) - 1
    || date.getDate() !== Number(dateOnly[3])
  )) return "확인 불가";
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function rawValueLabel(value: number | null | undefined, currency?: string | null) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "원본 값 없음";
  return `원본 값 ${value.toLocaleString("ko-KR", { maximumFractionDigits: 8 })}${currency ? ` ${currency}` : ""}`;
}
