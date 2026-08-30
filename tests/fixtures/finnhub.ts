export const finnhubQuoteFixture = {
  c: 190.5,
  d: 2.5,
  dp: 1.3298,
  h: 191.2,
  l: 187.4,
  o: 188,
  pc: 188,
  t: 1_725_000_000,
};

export const finnhubNewsFixture = [
  {
    datetime: 1_724_000_000,
    headline: "Older story",
    id: 1,
    image: "javascript:alert(1)",
    source: "Wire",
    summary: "<p>Older &amp; safe summary.</p>",
    url: "https://example.com/older",
  },
  {
    datetime: 1_726_000_000,
    headline: "Newest story",
    id: 2,
    source: "Wire",
    summary: "<strong>Newest</strong> summary.",
    url: "https://example.com/newest",
  },
  {
    datetime: 1_725_000_000,
    headline: "Unsafe story",
    id: 3,
    source: "Wire",
    summary: "Should be removed.",
    url: "file:///tmp/private",
  },
];
