export const federalReserveRssFixture = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Federal Reserve Monetary Policy</title>
    <item>
      <title>Earlier policy notice</title>
      <link>https://www.federalreserve.gov/newsevents/pressreleases/monetary20260603a.htm</link>
      <guid>notice-2026-06-03</guid>
      <pubDate>Wed, 03 Jun 2026 18:00:00 GMT</pubDate>
      <description><![CDATA[<p>An <strong>earlier</strong> policy notice.</p>]]></description>
    </item>
    <item>
      <title><![CDATA[Latest &amp; monetary policy release]]></title>
      <link>https://www.federalreserve.gov/newsevents/pressreleases/monetary20260605a.htm?ref=rss&amp;source=feed</link>
      <guid>notice-2026-06-05</guid>
      <pubDate>Fri, 05 Jun 2026 19:30:00 GMT</pubDate>
      <description><![CDATA[<p>The Board issued its latest <em>policy</em> statement &amp; implementation note.</p><script>discardThis()</script>]]></description>
    </item>
    <item>
      <title>Unsafe link must be excluded</title>
      <link>javascript:alert(1)</link>
      <guid>unsafe-link</guid>
      <pubDate>Sat, 06 Jun 2026 19:30:00 GMT</pubDate>
      <description>Unsafe URL fixture</description>
    </item>
  </channel>
</rss>`;

export const malformedFederalReserveRssFixture = `<?xml version="1.0"?>
<not-a-feed><item>missing RSS channel</item></not-a-feed>`;
