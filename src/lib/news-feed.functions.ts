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

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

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

function pickRaw(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  if (!m) return "";
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}

function firstImgInHtml(html: string): string | null {
  const m =
    html.match(/<img[^>]+src=["']([^"']+)["']/i) ||
    html.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
    html.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
    html.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp|gif))[^"']*["']/i);
  return m ? m[1] : null;
}

function parseRss(xml: string, source: string): NewsTweet[] {
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  return items.map((raw, i) => {
    const title = pick(raw, "title");
    const link = pick(raw, "link");
    const pub = pick(raw, "pubDate");
    const author = pick(raw, "dc:creator") || pick(raw, "author") || source;
    const desc = pick(raw, "description");
    const descRaw = pickRaw(raw, "description");
    const image = firstImgInHtml(raw) || firstImgInHtml(descRaw);
    const date = pub ? new Date(pub).toISOString() : new Date().toISOString();
    return {
      id: `${source}-${link || i}`,
      title,
      link,
      source,
      author,
      pubDate: date,
      summary: desc.slice(0, 280),
      image,
    };
  });
}

// Module-level cache: article URL -> og:image (or null when unavailable)
type ImgCacheEntry = { at: number; image: string | null };
const imageCache = new Map<string, ImgCacheEntry>();
const IMG_TTL = 6 * 60 * 60 * 1000; // 6 h — article hero images don't change

async function fetchOgImage(url: string): Promise<string | null> {
  const cached = imageCache.get(url);
  if (cached && Date.now() - cached.at < IMG_TTL) return cached.image;
  try {
    const r = await fetch(url, {
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml",
      },
    });
    if (!r.ok) {
      imageCache.set(url, { at: Date.now(), image: null });
      return null;
    }
    // Only need <head>; read first ~64KB to keep it cheap
    const reader = r.body?.getReader();
    let html = "";
    if (reader) {
      const dec = new TextDecoder();
      let total = 0;
      while (total < 64_000) {
        const { value, done } = await reader.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
        total += value.byteLength;
        if (/<\/head>/i.test(html)) break;
      }
      try {
        await reader.cancel();
      } catch {
        /* noop */
      }
    } else {
      html = await r.text();
    }
    const m =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    const image = m ? m[1] : null;
    imageCache.set(url, { at: Date.now(), image });
    return image;
  } catch {
    imageCache.set(url, { at: Date.now(), image: null });
    return null;
  }
}

export async function fetchNewsFeedData(): Promise<{ items: NewsTweet[] }> {
  const all: NewsTweet[] = [];
  await Promise.all(
    FEEDS.map(async (f) => {
      try {
        const r = await fetch(f.url, { headers: { "user-agent": UA }, redirect: "follow" });
        if (!r.ok) return;
        const xml = await r.text();
        all.push(...parseRss(xml, f.source));
      } catch {
        // ignore single-feed failure
      }
    }),
  );

  all.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  const items = all.slice(0, 120);

  // Hydrate og:image for the top items the user actually sees first.
  const HYDRATE = 30;
  await Promise.all(
    items.slice(0, HYDRATE).map(async (it) => {
      if (it.image || !it.link) return;
      it.image = await fetchOgImage(it.link);
    }),
  );

  return { items };
}

export const getNewsFeed = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeaders({
    "cache-control": "public, max-age=120, s-maxage=120",
  });

  return fetchNewsFeedData();
});
