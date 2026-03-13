import { NextRequest, NextResponse } from "next/server";
import axios, { AxiosError } from "axios";
import * as cheerio from "cheerio";

const ZENROWS_API = "https://api.zenrows.com/v1/";
const KOMIKU_URL  = "https://komiku.org";
const ZENROWS_KEY = process.env.ZENROWS_API_KEY ?? "";

async function fetchPage(url: string): Promise<string> {
  if (!ZENROWS_KEY) throw new Error("ZENROWS_API_KEY tidak ditemukan");
  const { data } = await axios({
    url:    ZENROWS_API,
    method: "GET",
    params: { url, apikey: ZENROWS_KEY, js_render: "true", wait: "5000" },
    timeout: 90000,
  });
  if (typeof data !== "string") throw new Error("Response bukan HTML");
  return data;
}

/* ══════════════════════════════════════════════
   GET /api/chapter?url=https://komiku.org/xxx
   Scrape semua gambar dari 1 chapter
══════════════════════════════════════════════ */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const chapterUrl = searchParams.get("url");

  if (!chapterUrl) {
    return NextResponse.json({ error: "parameter url wajib diisi" }, { status: 400 });
  }

  /* pastikan url dari komiku */
  if (!chapterUrl.includes("komiku.org")) {
    return NextResponse.json({ error: "hanya url komiku.org yang diizinkan" }, { status: 403 });
  }

  try {
    console.log("[chapter] scraping →", chapterUrl);
    const html = await fetchPage(chapterUrl);
    const $    = cheerio.load(html);

    const images: string[] = [];

    /* selector gambar chapter komiku */
    const selectors = [
      "#Baca_Komik img",
      ".baca-komik-adv img",
      ".chapter-image img",
      "#komik-image img",
      ".main-reading-area img",
      "div#Baca_Komik img",
      ".page-break img",
      "#readerarea img",
    ];

    for (const sel of selectors) {
      if ($(sel).length > 0) {
        console.log(`[chapter] selector match: ${sel} (${$(sel).length} gambar)`);
        $(sel).each((_, el) => {
          const src =
            $(el).attr("src") ||
            $(el).attr("data-src") ||
            $(el).attr("data-lazy-src") ||
            $(el).attr("data-original") || "";
          if (
            src &&
            src.startsWith("http") &&
            !src.includes("lazy.jpg") &&
            !src.includes("Loading.gif") &&
            !src.includes("ads") &&
            (src.includes(".jpg") || src.includes(".jpeg") ||
             src.includes(".png") || src.includes(".webp"))
          ) {
            images.push(src);
          }
        });
        break;
      }
    }

    /* fallback: cari semua img yang src-nya mirip chapter image */
    if (images.length === 0) {
      console.warn("[chapter] selector tidak match, fallback all img");
      $("img").each((_, el) => {
        const src =
          $(el).attr("src") ||
          $(el).attr("data-src") ||
          $(el).attr("data-lazy-src") || "";
        if (
          src &&
          src.startsWith("http") &&
          !src.includes("lazy.jpg") &&
          !src.includes("Loading.gif") &&
          !src.includes("logo") &&
          !src.includes("icon") &&
          !src.includes("ads") &&
          (src.includes(".jpg") || src.includes(".jpeg") ||
           src.includes(".png") || src.includes(".webp"))
        ) {
          images.push(src);
        }
      });
    }

    /* ambil judul chapter */
    const title =
      $("h1.entry-title, h1.chapter-title, .chapter-title, h1").first().text().trim() ||
      $("title").text().trim();

    /* ambil nav prev/next */
    const prevUrl =
      $("a.prev_page, a[rel='prev'], .prev-chapter a, #prev-chapter").first().attr("href") ?? "";
    const nextUrl =
      $("a.next_page, a[rel='next'], .next-chapter a, #next-chapter").first().attr("href") ?? "";

    console.log(`[chapter] OK: ${images.length} gambar`);

    return NextResponse.json({
      title,
      chapter_url: chapterUrl,
      total_pages: images.length,
      images,
      prev_url: prevUrl ? (prevUrl.startsWith("http") ? prevUrl : `${KOMIKU_URL}${prevUrl}`) : null,
      next_url: nextUrl ? (nextUrl.startsWith("http") ? nextUrl : `${KOMIKU_URL}${nextUrl}`) : null,
    });

  } catch (err) {
    const msg = err instanceof AxiosError
      ? `ZenRows error ${err.response?.status}: ${JSON.stringify(err.response?.data ?? err.message).slice(0, 200)}`
      : err instanceof Error ? err.message : "Unknown error";
    console.error("[chapter] error:", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}