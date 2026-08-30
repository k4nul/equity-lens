import { z } from "zod";
import { getFredApiKey } from "@/lib/env";
import { AppError, fetchJson } from "@/lib/http";
import type { ApiError, MacroIndicator, MacroSnapshot } from "@/lib/types";

const FRED_OBSERVATIONS_URL =
  "https://api.stlouisfed.org/fred/series/observations";

export const FRED_CACHE_SECONDS = 3_600;

export const FRED_SERIES_IDS = [
  "DFEDTARL",
  "DFEDTARU",
  "DFF",
  "CPIAUCSL",
  "UNRATE",
  "A191RL1Q225SBEA",
  "DGS10",
] as const;

export type FredSeriesId = (typeof FRED_SERIES_IDS)[number];

type FredSeriesConfig = {
  label: string;
  unit: string;
  observationLimit: number;
};

const FRED_SERIES_CONFIG: Record<FredSeriesId, FredSeriesConfig> = {
  DFEDTARL: {
    label: "연방기금금리 목표범위 하단",
    unit: "%",
    observationLimit: 10,
  },
  DFEDTARU: {
    label: "연방기금금리 목표범위 상단",
    unit: "%",
    observationLimit: 10,
  },
  DFF: {
    label: "유효 연방기금금리",
    unit: "%",
    observationLimit: 10,
  },
  CPIAUCSL: {
    label: "소비자물가지수 전년동월비",
    unit: "%",
    observationLimit: 13,
  },
  UNRATE: {
    label: "실업률",
    unit: "%",
    observationLimit: 10,
  },
  A191RL1Q225SBEA: {
    label: "실질 GDP 성장률(연율)",
    unit: "%",
    observationLimit: 10,
  },
  DGS10: {
    label: "미국 10년물 국채금리",
    unit: "%",
    observationLimit: 10,
  },
};

const fredObservationSchema = z.object({
  realtime_start: z.string().optional(),
  realtime_end: z.string().optional(),
  date: z.string(),
  value: z.string(),
});

const fredObservationsSchema = z.object({
  realtime_start: z.string().optional(),
  realtime_end: z.string().optional(),
  observations: z.array(fredObservationSchema),
});

type FredObservationsResponse = z.infer<typeof fredObservationsSchema>;
type FredObservation = z.infer<typeof fredObservationSchema>;

function fredObservationsUrl(seriesId: FredSeriesId, apiKey: string) {
  const url = new URL(FRED_OBSERVATIONS_URL);
  url.searchParams.set("series_id", seriesId);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("file_type", "json");
  url.searchParams.set("sort_order", "desc");
  url.searchParams.set(
    "limit",
    String(FRED_SERIES_CONFIG[seriesId].observationLimit),
  );
  return url;
}

function isDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function parseObservationValue(value: string) {
  const normalized = value.trim();
  if (!normalized || normalized === ".") return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function validObservations(response: FredObservationsResponse) {
  return response.observations
    .map((observation) => ({
      ...observation,
      numericValue: parseObservationValue(observation.value),
    }))
    .filter(
      (
        observation,
      ): observation is FredObservation & { numericValue: number } =>
        isDateOnly(observation.date) && observation.numericValue !== null,
    )
    .sort((left, right) => right.date.localeCompare(left.date));
}

function emptyIndicator(
  seriesId: FredSeriesId,
  fetchedAt: string,
  missingReason: string,
): MacroIndicator {
  const config = FRED_SERIES_CONFIG[seriesId];
  return {
    id: seriesId,
    label: config.label,
    value: null,
    unit: config.unit,
    observedAt: null,
    updatedAt: null,
    fetchedAt,
    missingReason,
  };
}

function normalizeLatestObservation(
  seriesId: FredSeriesId,
  response: FredObservationsResponse,
  fetchedAt: string,
) {
  const latest = validObservations(response)[0];
  if (!latest) {
    return emptyIndicator(
      seriesId,
      fetchedAt,
      "유효한 최신 관측값이 없습니다.",
    );
  }

  const config = FRED_SERIES_CONFIG[seriesId];
  return {
    id: seriesId,
    label: config.label,
    value: latest.numericValue,
    unit: config.unit,
    observedAt: latest.date,
    updatedAt: null,
    fetchedAt,
    missingReason: null,
  } satisfies MacroIndicator;
}

function dateOneYearEarlier(value: string) {
  const year = Number(value.slice(0, 4));
  return `${year - 1}${value.slice(4)}`;
}

function normalizeCpiYearOverYear(
  response: FredObservationsResponse,
  fetchedAt: string,
) {
  const observations = validObservations(response);
  const latest = observations[0];
  if (!latest) {
    return emptyIndicator(
      "CPIAUCSL",
      fetchedAt,
      "유효한 CPI 관측값이 없습니다.",
    );
  }

  const priorDate = dateOneYearEarlier(latest.date);
  const prior = observations.find(
    (observation) => observation.date === priorDate,
  );
  if (!prior || prior.numericValue <= 0) {
    return emptyIndicator(
      "CPIAUCSL",
      fetchedAt,
      "전년동월비 계산에 필요한 최근 13개월 CPI가 부족합니다.",
    );
  }

  const yearOverYear = (latest.numericValue / prior.numericValue - 1) * 100;
  return {
    id: "CPIAUCSL",
    label: FRED_SERIES_CONFIG.CPIAUCSL.label,
    value: Math.round(yearOverYear * 100) / 100,
    unit: FRED_SERIES_CONFIG.CPIAUCSL.unit,
    observedAt: latest.date,
    updatedAt: null,
    fetchedAt,
    missingReason: null,
  } satisfies MacroIndicator;
}

function parseFredResponse(payload: unknown) {
  const parsed = fredObservationsSchema.safeParse(payload);
  if (!parsed.success) {
    throw new AppError({
      code: "INVALID_PROVIDER_RESPONSE",
      message: "FRED 응답 형식이 예상과 다릅니다.",
      source: "FRED",
      retryable: true,
      status: 502,
    });
  }
  return parsed.data;
}

export function normalizeFredIndicator(
  seriesId: FredSeriesId,
  payload: unknown,
  fetchedAt = new Date().toISOString(),
): MacroIndicator {
  const response = parseFredResponse(payload);
  return seriesId === "CPIAUCSL"
    ? normalizeCpiYearOverYear(response, fetchedAt)
    : normalizeLatestObservation(seriesId, response, fetchedAt);
}

type FredPayloads = Partial<Record<FredSeriesId, unknown>>;

export function normalizeFredSnapshot(
  payloads: FredPayloads,
  fetchedAt = new Date().toISOString(),
  errors: Partial<Record<FredSeriesId, ApiError>> = {},
): MacroSnapshot {
  const indicator = (seriesId: FredSeriesId) => {
    const payload = payloads[seriesId];
    const error = errors[seriesId];
    const missingReason = error?.code === "RATE_LIMITED"
      ? "FRED API 호출 한도에 도달해 이 시계열을 갱신하지 못했습니다."
      : error?.code === "PROVIDER_TIMEOUT"
        ? "FRED 응답 시간이 초과되어 이 시계열을 갱신하지 못했습니다."
        : "FRED에서 시계열을 가져오지 못했습니다.";
    return payload === undefined
      ? emptyIndicator(
          seriesId,
          fetchedAt,
          missingReason,
        )
      : normalizeFredIndicator(seriesId, payload, fetchedAt);
  };

  return {
    targetRateLower: indicator("DFEDTARL"),
    targetRateUpper: indicator("DFEDTARU"),
    effectiveRate: indicator("DFF"),
    cpiYearOverYear: indicator("CPIAUCSL"),
    unemploymentRate: indicator("UNRATE"),
    realGdpGrowth: indicator("A191RL1Q225SBEA"),
    treasury10Year: indicator("DGS10"),
    errors,
    fetchedAt,
  };
}

async function fetchFredSeries(seriesId: FredSeriesId, apiKey: string) {
  return fetchJson(
    fredObservationsUrl(seriesId, apiKey),
    fredObservationsSchema,
    {
      source: "FRED",
      next: { revalidate: FRED_CACHE_SECONDS },
    },
  );
}

export async function getMacroSnapshot(): Promise<MacroSnapshot> {
  const apiKey = getFredApiKey();
  const fetchedAt = new Date().toISOString();
  const results = await Promise.allSettled(
    FRED_SERIES_IDS.map(async (seriesId) => ({
      seriesId,
      payload: await fetchFredSeries(seriesId, apiKey),
    })),
  );

  const payloads: FredPayloads = {};
  const errors: Partial<Record<FredSeriesId, ApiError>> = {};
  let firstError: unknown;
  results.forEach((result, index) => {
    const seriesId = FRED_SERIES_IDS[index];
    if (result.status === "fulfilled") {
      payloads[result.value.seriesId] = result.value.payload;
    } else {
      firstError ??= result.reason;
      errors[seriesId] = result.reason instanceof AppError
        ? result.reason.toJSON()
        : {
            code: "PROVIDER_UNAVAILABLE",
            message: "FRED 시계열을 가져오지 못했습니다.",
            source: "FRED",
            retryable: true,
          };
    }
  });

  if (Object.keys(payloads).length === 0) throw firstError;
  return normalizeFredSnapshot(payloads, fetchedAt, errors);
}
