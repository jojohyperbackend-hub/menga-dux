import { NextRequest, NextResponse } from "next/server";
import axios, { AxiosError } from "axios";
import * as cheerio from "cheerio";

const ZENROWS_API = "https://api.zenrows.com/v1/";
const KOMIKU_URL  = "https://komiku.org";
const ZENROWS_KEY = process.env.ZENROWS_API_KEY ?? "";

/* ══════════════════════════════════════════════
   fetch HTML via ZenRows — js_render wajib
   karena komiku render konten pakai JavaScript
══════════════════════════════════════════════ */
async function fetchPage(targetUrl: string): Promise<string> {
  if (!ZENROWS_KEY) throw new Error("ZENROWS_API_KEY tidak ditemukan di .env.local");

  const { data } = await axios({
    url:    ZENROWS_API,
    method: "GET",
    params: {
      url:       targetUrl,
      apikey:    ZENROWS_KEY,
      js_render: "true",
      wait:      "5000",
    },
    timeout: 90000,
  });

  if (typeof data !== "string") throw new Error(`Response bukan HTML: ${typeof data}`);
  return data;
}

/* ══════════════════════════════════════════════
   scrape list manga — /pustaka/
══════════════════════════════════════════════ */
function scrapeMangaList(html: string) {
  const $ = cheerio.load(html);
  const results: {
    manga_id: string; title: string; cover: string;
    latest_chapter: string; chapter_url: string;
    manga_url: string; type: string;
  }[] = [];

  /* log semua selector yang ada untuk debug */
  const candidates = ["div.bge","div.ls1","div.ls5","div.gl-item",
    "li.wlbi","article.animpost",".listupd .bs","div.utao"];
  for (const s of candidates) {
    if ($(s).length > 0) console.log(`[komik] found selector "${s}": ${$(s).length}`);
  }

  /* log innerHTML 3 div.bge pertama supaya tau struktur asli */
  $("div.bge").each((i, el) => {
    if (i < 3) console.log(`[bge-${i}] HTML:`, $(el).html()?.slice(0, 600));
  });

  $("div.bge").each((_, el) => {
    /* cari semua anchor di dalam div.bge */
    const anchors  = $(el).find("a");
    /* anchor pertama biasanya ke halaman manga */
    const mainHref = anchors.first().attr("href") ?? "";
    /* cari anchor yang href-nya ke /manga/ */
    let mangaAnchor = anchors.filter((_, a) => ($(a).attr("href") ?? "").includes("/manga/")).first();
    if (!mangaAnchor.length) mangaAnchor = anchors.first();

    const rawHref = mangaAnchor.attr("href") ?? mainHref;
    if (!rawHref) return;

    /* judul: dari img alt, title attr, atau teks anchor */
    const img   = $(el).find("img").first();
    const title = img.attr("alt")?.trim()
                  || mangaAnchor.attr("title")?.trim()
                  || $(el).find("h3,h2,h4,.title,.manga-title").first().text().trim()
                  || anchors.first().text().trim()
                  || "";
    if (!title) return;

    /* cover: semua kemungkinan attr */
    const cover = img.attr("src")
                  || img.attr("data-src")
                  || img.attr("data-lazy-src")
                  || img.attr("data-original")
                  || img.attr("srcset")?.split(" ")[0]
                  || "";

    /* chapter: anchor yang href-nya bukan ke /manga/ */
    const chAnchor = anchors.filter((_, a) => {
      const h = $(a).attr("href") ?? "";
      return h.length > 0 && !h.includes("/manga/") && h !== rawHref;
    }).first();

    const chUrl = chAnchor.attr("href") ?? "";
    const slug  = rawHref.replace(/\/$/, "").split("/").pop() ?? rawHref;
    const validCover = cover
      && !cover.includes("lazy.jpg")
      && !cover.includes("Loading.gif")
      && !cover.includes("data:image");

    results.push({
      manga_id:       slug,
      title,
      cover:          validCover
                        ? (cover.startsWith("http") ? cover : `${KOMIKU_URL}${cover}`)
                        : "",
      latest_chapter: chAnchor.text().trim()
                      || $(el).find(".chapter,.ch-name,.latest").first().text().trim(),
      chapter_url:    chUrl ? (chUrl.startsWith("http") ? chUrl : `${KOMIKU_URL}${chUrl}`) : "",
      manga_url:      rawHref.startsWith("http") ? rawHref : `${KOMIKU_URL}${rawHref}`,
      type:           $(el).find("span,small,.type,.badge,.tpe").first().text().trim() || "Manga",
    });
  });

  return results;
}

/* ══════════════════════════════════════════════
   scrape trending — /other/hot/
══════════════════════════════════════════════ */
function scrapeTrending(html: string) {
  const $ = cheerio.load(html);
  const results: {
    manga_id: string; title: string; cover: string;
    latest_chapter: string; chapter_url: string;
    manga_url: string; genre: string;
  }[] = [];

  const candidates = ["div.bge","div.bge2","div.tle",".hot-list li",
    ".ranking-item","div.mpo","li.wlbi"];
  for (const s of candidates) {
    if ($(s).length > 0) console.log(`[trending] found selector "${s}": ${$(s).length}`);
  }

  $("div.bge, div.bge2, div.tle, li.wlbi").each((_, el) => {
    const anchor  = $(el).find("a").first();
    const img     = $(el).find("img").first();
    const rawHref = anchor.attr("href") ?? "";
    const title   = img.attr("alt")?.trim()
                    || anchor.attr("title")?.trim()
                    || $(el).find("h3,h2,.title").first().text().trim() || "";
    const cover   = img.attr("src") || img.attr("data-src") || img.attr("data-lazy-src") || "";
    const validCover = cover && !cover.includes("lazy.jpg") && !cover.includes("Loading.gif");
    if (!rawHref || !title) return;
    const slug = rawHref.replace(/\/$/, "").split("/").pop() ?? rawHref;
    results.push({
      manga_id:       slug,
      title,
      cover:          validCover ? (cover.startsWith("http") ? cover : `${KOMIKU_URL}${cover}`) : "",
      latest_chapter: $(el).find("a.xcstraight,.chapter,.ch-name").first().text().trim(),
      chapter_url:    rawHref.startsWith("http") ? rawHref : `${KOMIKU_URL}${rawHref}`,
      manga_url:      rawHref.startsWith("http") ? rawHref : `${KOMIKU_URL}${rawHref}`,
      genre:          $(el).find("span.genre,a.genre,.mpo-genre").first().text().trim(),
    });
  });

  if (results.length === 0) {
    return scrapeMangaList(html).slice(0, 10).map(m => ({ ...m, genre: m.type }));
  }
  return results.slice(0, 10);
}

/* ══════════════════════════════════════════════
   scrape search
══════════════════════════════════════════════ */
function scrapeSearch(html: string) {
  const $ = cheerio.load(html);
  const results: {
    manga_id: string; title: string; cover: string;
    latest_chapter: string; manga_url: string;
  }[] = [];

  $("div.bge, div.ls5, .kwd-result, article").each((_, el) => {
    const anchor  = $(el).find("a").first();
    const img     = $(el).find("img").first();
    const rawHref = anchor.attr("href") ?? "";
    const title   = img.attr("alt")?.trim()
                    || anchor.attr("title")?.trim()
                    || $(el).find("h3,h2,.title").first().text().trim() || "";
    const cover   = img.attr("src") || img.attr("data-src") || img.attr("data-lazy-src") || "";
    const validCover = cover && !cover.includes("lazy.jpg") && !cover.includes("Loading.gif");
    if (!rawHref || !title) return;
    const slug = rawHref.replace(/\/$/, "").split("/").pop() ?? rawHref;
    results.push({
      manga_id:       slug,
      title,
      cover:          validCover ? (cover.startsWith("http") ? cover : `${KOMIKU_URL}${cover}`) : "",
      latest_chapter: $(el).find("a.xcstraight,.chapter,.ch-name").first().text().trim(),
      manga_url:      rawHref.startsWith("http") ? rawHref : `${KOMIKU_URL}${rawHref}`,
    });
  });
  return results;
}

/* ══════════════════════════════════════════════
   error handler
══════════════════════════════════════════════ */
function parseError(err: unknown): { message: string; status: number } {
  if (err instanceof AxiosError) {
    const s = err.response?.status ?? 500;
    const d = err.response?.data;
    if (s === 401) return { message: "ZenRows API key tidak valid", status: 401 };
    if (s === 422) return { message: `ZenRows tidak bisa akses URL: ${JSON.stringify(d)}`, status: 422 };
    if (s === 429) return { message: "ZenRows rate limit, coba lagi nanti", status: 429 };
    if (err.code === "ECONNABORTED") return { message: "Timeout 60 detik", status: 504 };
    return { message: `ZenRows error ${s}: ${JSON.stringify(d ?? err.message).slice(0, 300)}`, status: s };
  }
  if (err instanceof Error) return { message: err.message, status: 500 };
  return { message: "Unknown error", status: 500 };
}

/* ══════════════════════════════════════════════
   GET /api/komik
   ?type=list          → manga terbaru
   ?type=trending      → manga populer
   ?type=search&q=xxx  → cari manga
   ?type=list&page=2   → pagination
══════════════════════════════════════════════ */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type  = searchParams.get("type") ?? "list";
  const query = searchParams.get("q") ?? "";
  const page  = parseInt(searchParams.get("page") ?? "1");

  if (!ZENROWS_KEY) {
    return NextResponse.json(
      { error: "ZENROWS_API_KEY tidak ditemukan — cek .env.local dan restart" },
      { status: 500 }
    );
  }

  try {
    /* ── list ── */
    if (type === "list") {
      const targetUrl = page > 1
        ? `${KOMIKU_URL}/pustaka/?page=${page}`
        : `${KOMIKU_URL}/pustaka/`;
      console.log(`[komik] list page=${page} →`, targetUrl);
      const html  = await fetchPage(targetUrl);
      const manga = scrapeMangaList(html);

      if (manga.length === 0) {
        return NextResponse.json(
          { error: "Scraping kosong — cek terminal untuk log div.bge HTML" },
          { status: 404 }
        );
      }
      console.log(`[komik] OK: ${manga.length} manga`);
      return NextResponse.json({ type: "list", page, total: manga.length, data: manga });
    }

    /* ── trending ── */
    if (type === "trending") {
      const targetUrl = `${KOMIKU_URL}/other/hot/`;
      console.log("[komik] trending →", targetUrl);
      const html     = await fetchPage(targetUrl);
      const trending = scrapeTrending(html);
      console.log(`[komik] trending: ${trending.length} manga`);
      return NextResponse.json({ type: "trending", total: trending.length, data: trending });
    }

    /* ── search ── */
    if (type === "search") {
      if (!query) return NextResponse.json({ error: "q wajib diisi" }, { status: 400 });
      const searchUrl = `${KOMIKU_URL}/?post_type=manga&s=${encodeURIComponent(query)}`;
      console.log("[komik] search →", searchUrl);
      const html    = await fetchPage(searchUrl);
      const results = scrapeSearch(html);
      console.log(`[komik] search "${query}": ${results.length} hasil`);
      return NextResponse.json({ type: "search", query, total: results.length, data: results });
    }

    return NextResponse.json({ error: "type tidak valid: list | trending | search" }, { status: 400 });

  } catch (err) {
    const { message, status } = parseError(err);
    console.error("[komik] error:", message);
    return NextResponse.json({ error: message }, { status });
  }
}