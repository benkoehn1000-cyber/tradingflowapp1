import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";

export type NewsTweet = {
  id: string;
  title: string;
  link: string;
  source: string;
  author: string;
  pubDate: string; // ISO
  summary: string;
  image: string | null;
};

const FEEDS: { url: string; source: string }[] = [
  { url: "https://www.forexlive.com/feed/news", source: "ForexLive" },
  { url: "https://www.forexlive.com/feed/centralbank", source: "ForexLive · CB" },
  { url: "https://www.forexlive.com/feed/cryptocurrency", source: "ForexLive · Crypto" },
];

function pick(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  if (!m) return "";
  return m[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function extractImage(raw: string): string | null {
  const enc = raw.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpe?g|png|webp|gif))[^"']*["']/i);
  if (enc) return enc[1];
  const media = raw.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i);
  if (media) return media[1];
  const desc = raw.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] ?? "";
  const cdata = desc.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const img = cdata.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (img) return img[1];
  const content = raw.match(/<content:encoded[^>]*>([\s\S]*?)<\/content:encoded>/i)?.[1] ?? "";
  const ccdata = content.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const img2 = ccdata.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (img2) return img2[1];
  return null;
}

function parseRss(xml: string, source: string): NewsTweet[] {
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  return items.map((raw, i) => {
    const title = pick(raw, "title");
    const link = pick(raw, "link");
    const pub = pick(raw, "pubDate");
    const author = pick(raw, "dc:creator") || pick(raw, "author") || source;
    const desc = pick(raw, "description");
    const date = pub ? new Date(pub).toISOString() : new Date().toISOString();
    return {
      id: `${source}-${link || i}`,
      title,
      link,
      source,
      author,
      pubDate: date,
      summary: desc.slice(0, 280),
      image: extractImage(raw),
    };
  });
}

export const getNewsFeed = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeaders({
    "cache-control": "public, max-age=60, s-maxage=60",
  });

  const all: NewsTweet[] = [];
  await Promise.all(
    FEEDS.map(async (f) => {
      try {
        const r = await fetch(f.url, {
          headers: { "user-agent": "Mozilla/5.0 LovableNewsBot" },
        });
        if (!r.ok) return;
        const xml = await r.text();
        all.push(...parseRss(xml, f.source));
      } catch {
        // ignore single-feed failure
      }
    })
  );

  all.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  return { items: all.slice(0, 120) };
});
