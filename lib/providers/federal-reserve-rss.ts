import { XMLParser } from "fast-xml-parser";
import { AppError, fetchText, safeHttpUrl } from "@/lib/http";
import type { FedNewsItem } from "@/lib/types";

export const FEDERAL_RESERVE_RSS_URL =
  "https://www.federalreserve.gov/feeds/press_monetary.xml";
export const FEDERAL_RESERVE_RSS_CACHE_SECONDS = 900;

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function firstValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function textValue(value: unknown): string {
  const first = firstValue(value);
  if (typeof first === "string" || typeof first === "number") {
    return String(first);
  }

  const record = asRecord(first);
  if (!record) return "";
  for (const key of ["#text", "__cdata", "_text"]) {
    if (key in record) return textValue(record[key]);
  }
  return "";
}

function decodeEntity(entity: string) {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: '"',
  };
  const normalized = entity.toLowerCase();
  if (normalized in named) return named[normalized];

  const isHex = normalized.startsWith("#x");
  const isDecimal = normalized.startsWith("#") && !isHex;
  if (!isHex && !isDecimal) return `&${entity};`;

  const codePoint = Number.parseInt(
    normalized.slice(isHex ? 2 : 1),
    isHex ? 16 : 10,
  );
  if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return " ";
  }
  return String.fromCodePoint(codePoint);
}

function decodeHtmlEntities(value: string) {
  return value.replace(
    /&(#x[\da-f]+|#\d+|amp|apos|gt|lt|nbsp|quot);/gi,
    (_, entity: string) => decodeEntity(entity),
  );
}

export function cleanFedText(value: string) {
  return decodeHtmlEntities(value)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function conciseDescription(description: string, title: string) {
  const cleaned = cleanFedText(description) || cleanFedText(title);
  const characters = Array.from(cleaned);
  return characters.length > 240
    ? `${characters.slice(0, 237).join("").trimEnd()}…`
    : cleaned;
}

function rssLink(item: UnknownRecord) {
  const linkValue = firstValue(item.link);
  const linkRecord = asRecord(linkValue);
  const raw = linkRecord?.["@_href"] ?? linkValue;
  return safeHttpUrl(decodeHtmlEntities(textValue(raw)));
}

function normalizeItem(value: unknown): FedNewsItem | null {
  const item = asRecord(value);
  if (!item) return null;

  const title = cleanFedText(textValue(item.title));
  const url = rssLink(item);
  const published = textValue(
    item.pubDate ?? item.published ?? item.updated ?? item.date,
  );
  const publishedTimestamp = Date.parse(published);
  if (!title || !url || !Number.isFinite(publishedTimestamp)) return null;

  const description = textValue(
    item.description ?? item.summary ?? item["content:encoded"],
  );
  const guid = cleanFedText(textValue(item.guid ?? item.id));
  return {
    id: guid || url,
    title,
    publishedAt: new Date(publishedTimestamp).toISOString(),
    url,
    summary: conciseDescription(description, title),
  };
}

function extractRssItems(payload: unknown) {
  const root = asRecord(payload);
  const rss = asRecord(firstValue(root?.rss));
  const channel = asRecord(firstValue(rss?.channel));
  if (channel) {
    const items = channel.item;
    return items === undefined
      ? []
      : Array.isArray(items)
        ? items
        : [items];
  }

  const feed = asRecord(firstValue(root?.feed));
  if (feed) {
    const entries = feed.entry;
    return entries === undefined
      ? []
      : Array.isArray(entries)
        ? entries
        : [entries];
  }
  return null;
}

export function parseFederalReserveRss(xml: string): FedNewsItem[] {
  let parsed: unknown;
  try {
    parsed = new XMLParser({
      ignoreAttributes: false,
      parseTagValue: false,
      processEntities: false,
      trimValues: true,
    }).parse(xml);
  } catch {
    throw new AppError({
      code: "INVALID_PROVIDER_RESPONSE",
      message: "Federal Reserve RSS를 해석할 수 없습니다.",
      source: "Federal Reserve",
      retryable: true,
      status: 502,
    });
  }

  const rawItems = extractRssItems(parsed);
  if (!rawItems) {
    throw new AppError({
      code: "INVALID_PROVIDER_RESPONSE",
      message: "Federal Reserve RSS 형식이 예상과 다릅니다.",
      source: "Federal Reserve",
      retryable: true,
      status: 502,
    });
  }

  const seen = new Set<string>();
  return rawItems
    .map(normalizeItem)
    .filter((item): item is FedNewsItem => {
      if (!item || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .sort(
      (left, right) =>
        Date.parse(right.publishedAt) - Date.parse(left.publishedAt),
    )
    .slice(0, 20);
}

export type FederalReserveNews = {
  items: FedNewsItem[];
  fetchedAt: string;
};

export async function getFederalReserveNews(): Promise<FederalReserveNews> {
  const xml = await fetchText(new URL(FEDERAL_RESERVE_RSS_URL), {
    source: "Federal Reserve",
    headers: {
      Accept: "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8",
    },
    next: { revalidate: FEDERAL_RESERVE_RSS_CACHE_SECONDS },
  });
  return {
    items: parseFederalReserveRss(xml),
    fetchedAt: new Date().toISOString(),
  };
}
