"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth, logout, onAuthStateChanged, User } from "@/lib/firebase";

/* ─── types ──────────────────────────────────────── */
interface Manga {
  manga_id: string;
  title: string;
  cover: string;
  latest_chapter: string;
  chapter_url: string;
  manga_url: string;
  type?: string;
  genre?: string;
}

interface RatingMap {
  [manga_id: string]: { average: number; total: number; mine: number | null };
}

interface ChapterData {
  title: string;
  chapter_url: string;
  total_pages: number;
  images: string[];
  prev_url: string | null;
  next_url: string | null;
}

/* ─── helpers ────────────────────────────────────── */
function getCookieName(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)guest_name=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : "";
}

function clearGuestCookie() {
  document.cookie = "guest_name=; path=/; max-age=0";
}

function StarRow({
  value,
  interactive,
  onRate,
}: {
  value: number;
  interactive: boolean;
  onRate?: (n: number) => void;
}) {
  const [hovered, setHovered] = useState(0);
  const display = hovered || value;
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!interactive}
          onClick={() => onRate?.(n)}
          onMouseEnter={() => interactive && setHovered(n)}
          onMouseLeave={() => interactive && setHovered(0)}
          className={`text-base leading-none transition-transform duration-100 ${
            interactive ? "cursor-pointer hover:scale-125" : "cursor-default"
          } ${n <= display ? "text-[#FF6B9D]" : "text-[#F0E6EC]"}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   PAGE
═══════════════════════════════════════════════════ */
export default function HomePage() {
  const router = useRouter();

  /* ─── auth state ───────────────────────────────── */
  const [user, setUser] = useState<User | null>(null);
  const [guestName, setGuestName] = useState("");
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    setGuestName(getCookieName());
    return () => unsub();
  }, []);

  const displayName = user?.displayName ?? user?.email ?? guestName ?? "Pembaca";
  const avatarLetter = displayName.charAt(0).toUpperCase();

  /* ─── manga data ───────────────────────────────── */
  const [mangaList, setMangaList] = useState<Manga[]>([]);
  const [trending, setTrending] = useState<Manga[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  /* ─── search ───────────────────────────────────── */
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Manga[] | null>(null);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ─── ratings ──────────────────────────────────── */
  const [ratings, setRatings] = useState<RatingMap>({});

  /* ─── hover overlay ────────────────────────────── */
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  /* ─── reader ───────────────────────────────────── */
  const [reader, setReader] = useState<ChapterData | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState("");
  const readerTopRef = useRef<HTMLDivElement>(null);

  /* ─── fetch manga list ─────────────────────────── */
  const fetchList = useCallback(async (pg: number, append = false) => {
    try {
      const res = await fetch(`/api/komik?type=list&page=${pg}`);
      const json = await res.json();
      if (json.data) {
        setMangaList((prev) => {
          const combined = append ? [...prev, ...json.data] : json.data;
          const seen = new Set<string>();
          return combined.filter((m: Manga) => {
            if (seen.has(m.manga_id)) return false;
            seen.add(m.manga_id);
            return true;
          });
        });
      }
    } catch {
      /* silent */
    }
  }, []);

  /* ─── fetch trending ───────────────────────────── */
  const fetchTrending = useCallback(async () => {
    try {
      const res = await fetch("/api/komik?type=trending");
      const json = await res.json();
      if (json.data) setTrending(json.data.slice(0, 5));
    } catch {
      /* silent */
    }
  }, []);

  /* ─── fetch rating for a manga ─────────────────── */
  const fetchRating = useCallback(async (manga_id: string) => {
    try {
      const res = await fetch(`/api/crud?manga_id=${manga_id}`);
      const json = await res.json();
      setRatings((prev) => ({
        ...prev,
        [manga_id]: {
          average: json.average_rating ?? 0,
          total: json.total_ratings ?? 0,
          mine: null,
        },
      }));
    } catch {
      /* silent */
    }
  }, []);

  /* ─── submit rating ────────────────────────────── */
  const submitRating = useCallback(
    async (manga: Manga, score: number) => {
      const uid = user?.uid ?? guestName;
      const email = user?.email ?? `${guestName}@guest.local`;
      if (!uid) return;

      const existing = ratings[manga.manga_id]?.mine;
      const method = existing !== null ? "PATCH" : "POST";
      const body =
        method === "POST"
          ? { manga_id: manga.manga_id, manga_title: manga.title, user_id: uid, user_email: email, rating: score }
          : { manga_id: manga.manga_id, user_id: uid, rating: score };

      await fetch("/api/crud", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      setRatings((prev) => ({
        ...prev,
        [manga.manga_id]: { ...prev[manga.manga_id], mine: score },
      }));
      await fetchRating(manga.manga_id);
    },
    [user, guestName, ratings, fetchRating]
  );

  /* ─── open reader ──────────────────────────────── */
  const openReader = useCallback(async (chapterUrl: string) => {
    if (!chapterUrl) return;
    setReaderLoading(true);
    setReaderError("");
    setReader(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const res  = await fetch(`/api/chapter?url=${encodeURIComponent(chapterUrl)}`);
      const json = await res.json();
      if (json.error) { setReaderError(json.error); return; }
      setReader(json);
    } catch {
      setReaderError("Gagal memuat chapter, coba lagi ~");
    } finally {
      setReaderLoading(false);
    }
  }, []);

  const closeReader = useCallback(() => {
    setReader(null);
    setReaderError("");
  }, []);

  /* ─── search debounce ──────────────────────────── */
  const handleSearch = (val: string) => {
    setQuery(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (!val.trim()) { setSearchResults(null); return; }
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/komik?type=search&q=${encodeURIComponent(val)}`);
        const json = await res.json();
        setSearchResults(json.data ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 500);
  };

  /* ─── load more ────────────────────────────────── */
  const handleLoadMore = async () => {
    setLoadingMore(true);
    const next = page + 1;
    await fetchList(next, true);
    setPage(next);
    setLoadingMore(false);
  };

  /* ─── logout with sweetalert2 ──────────────────── */
  const handleLogout = useCallback(async () => {
    /* dynamic import sweetalert2 — hanya load saat dibutuhkan */
    const Swal = (await import("sweetalert2")).default;
    const result = await Swal.fire({
      title: "Keluar dulu? 🌸",
      text: "Kamu yakin mau logout dari menga-dux?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, keluar",
      cancelButtonText: "Batal",
      confirmButtonColor: "#FF6B9D",
      cancelButtonColor: "#9B9BB4",
      borderRadius: "1rem",
      background: "#fff",
      customClass: {
        popup: "!rounded-3xl !font-sans",
        title: "!text-[#1A1A2E] !font-bold",
        htmlContainer: "!text-[#9B9BB4]",
      },
    });
    if (!result.isConfirmed) return;

    if (user) await logout();
    clearGuestCookie();
    router.push("/login");
  }, [user, router]);

  /* ─── initial fetch ────────────────────────────── */
  useEffect(() => {
    Promise.all([fetchList(1), fetchTrending()]).finally(() => setLoading(false));
  }, [fetchList, fetchTrending]);

  /* ─── fetch ratings when list ready ───────────── */
  useEffect(() => {
    mangaList.slice(0, 12).forEach((m) => {
      if (!ratings[m.manga_id]) fetchRating(m.manga_id);
    });
  }, [mangaList]); // eslint-disable-line

  const displayList = searchResults ?? mangaList;

  /* ─── skeleton card ────────────────────────────── */
  const SkeletonCard = () => (
    <div className="rounded-2xl overflow-hidden border border-[#F0E6EC] bg-white animate-pulse">
      <div className="aspect-[3/4] bg-[#FFF0F5]" />
      <div className="p-3 space-y-2">
        <div className="h-3 bg-[#F0E6EC] rounded-full w-4/5" />
        <div className="h-2 bg-[#F0E6EC] rounded-full w-2/3" />
        <div className="h-6 bg-[#FFB7C5] rounded-xl opacity-40 mt-1" />
      </div>
    </div>
  );

  /* ─── manga card ───────────────────────────────── */
  const MangaCard = ({ manga }: { manga: Manga }) => {
    const r = ratings[manga.manga_id];
    const isHovered = hoveredId === manga.manga_id;

    return (
      <div
        className="relative rounded-2xl overflow-hidden border border-[#F0E6EC] bg-white group cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(255,107,157,0.15)]"
        onMouseEnter={() => setHoveredId(manga.manga_id)}
        onMouseLeave={() => setHoveredId(null)}
      >
        {/* cover */}
        <div className="relative aspect-[3/4] overflow-hidden bg-[#FFF0F5]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={manga.cover || "/placeholder.png"}
            alt={manga.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                "https://placehold.co/300x400/FFF0F5/FFB7C5?text=✿";
            }}
          />

          {/* type badge */}
          {manga.type && (
            <span className="absolute top-2 left-2 text-[9px] font-bold uppercase tracking-wider bg-[#FF6B9D] text-white px-2 py-0.5 rounded-full">
              {manga.type}
            </span>
          )}

          {/* hover overlay */}
          <div
            className={`absolute inset-0 bg-[#1A1A2E]/80 flex flex-col justify-end p-3 transition-opacity duration-200 ${
              isHovered ? "opacity-100" : "opacity-0"
            }`}
          >
            <p className="text-white text-xs font-semibold leading-snug line-clamp-3 mb-2">
              {manga.title}
            </p>
            {manga.genre && (
              <span className="text-[#FFB7C5] text-[10px] mb-2">{manga.genre}</span>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); openReader(manga.chapter_url || manga.manga_url); }}
              className="w-full py-1.5 rounded-xl bg-[#FFB7C5] hover:bg-[#FF6B9D] text-white text-[11px] font-bold text-center transition-colors duration-150"
            >
              Baca Sekarang
            </button>
          </div>
        </div>

        {/* info */}
        <div className="p-3 space-y-1.5">
          <p className="text-xs font-semibold text-[#1A1A2E] line-clamp-2 leading-snug">
            {manga.title}
          </p>
          <p className="text-[10px] text-[#9B9BB4] truncate">
            {manga.latest_chapter || "—"}
          </p>

          {/* rating row */}
          <div className="flex items-center justify-between pt-0.5">
            <StarRow
              value={r?.mine ?? r?.average ?? 0}
              interactive={authReady}
              onRate={(score) => submitRating(manga, score)}
            />
            {r && (
              <span className="text-[10px] text-[#9B9BB4] tabular-nums">
                {r.average.toFixed(1)} ({r.total})
              </span>
            )}
          </div>

          <button
            onClick={() => openReader(manga.chapter_url || manga.manga_url)}
            className="mt-1 w-full py-1.5 rounded-xl border border-[#FFB7C5] text-[#FF6B9D] hover:bg-[#FFB7C5] hover:text-white text-[11px] font-semibold text-center transition-all duration-150 active:scale-95"
          >
            Baca
          </button>
        </div>
      </div>
    );
  };

  /* ─── trending card ────────────────────────────── */
  const TrendingCard = ({ manga, idx }: { manga: Manga; idx: number }) => (
    <a
      href={manga.chapter_url || manga.manga_url}
      target="_blank"
      rel="noopener noreferrer"
      className="relative flex-shrink-0 w-36 sm:w-44 rounded-2xl overflow-hidden border border-[#F0E6EC] group transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(255,107,157,0.18)]"
      style={{ animationDelay: `${idx * 60}ms` }}
    >
      <div className="relative aspect-[3/4] bg-[#FFF0F5]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={manga.cover}
          alt={manga.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src =
              "https://placehold.co/300x400/FFF0F5/FFB7C5?text=✿";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A2E]/80 via-transparent to-transparent" />
        <span className="absolute top-2 left-2 text-[9px] font-black bg-[#FF6B9D] text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
          #{idx + 1}
        </span>
        <div className="absolute bottom-0 left-0 right-0 p-3">
          <p className="text-white text-[11px] font-bold leading-tight line-clamp-2">
            {manga.title}
          </p>
          <p className="text-[#FFB7C5] text-[10px] mt-0.5 truncate">
            {manga.latest_chapter || manga.genre || "—"}
          </p>
        </div>
      </div>
    </a>
  );

  /* ══════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-white">
      {/* ══ READER VIEW ══════════════════════════════ */}
      {(reader || readerLoading || readerError) && (
        <div className="min-h-screen bg-[#1A1A2E]" ref={readerTopRef}>

          {/* reader header */}
          <div className="sticky top-0 z-50 bg-[#1A1A2E]/95 backdrop-blur-sm border-b border-white/10 px-4 py-3 flex items-center gap-3">
            <button
              onClick={closeReader}
              className="flex items-center gap-1.5 text-[#FFB7C5] hover:text-[#FF6B9D] text-xs font-medium transition-colors shrink-0"
            >
              ← Kembali
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-semibold truncate">
                {reader?.title || "Memuat chapter..."}
              </p>
              {reader && (
                <p className="text-[#9B9BB4] text-[10px]">{reader.total_pages} halaman</p>
              )}
            </div>
            {/* prev / next chapter */}
            {reader && (
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => reader.prev_url && openReader(reader.prev_url)}
                  disabled={!reader.prev_url}
                  className="px-3 py-1.5 rounded-xl border border-white/10 text-[#FFB7C5] hover:bg-white/10 disabled:opacity-30 text-[11px] font-medium transition-all"
                >
                  ← Prev
                </button>
                <button
                  onClick={() => reader.next_url && openReader(reader.next_url)}
                  disabled={!reader.next_url}
                  className="px-3 py-1.5 rounded-xl border border-white/10 text-[#FFB7C5] hover:bg-white/10 disabled:opacity-30 text-[11px] font-medium transition-all"
                >
                  Next →
                </button>
              </div>
            )}
          </div>

          {/* loading state */}
          {readerLoading && (
            <div className="flex flex-col items-center justify-center py-32 gap-4">
              <div className="w-10 h-10 rounded-full border-2 border-[#FFB7C5] border-t-[#FF6B9D] animate-spin" />
              <p className="text-[#9B9BB4] text-sm">Memuat chapter... 🌸</p>
            </div>
          )}

          {/* error state */}
          {readerError && !readerLoading && (
            <div className="flex flex-col items-center justify-center py-32 gap-4">
              <span className="text-4xl">😿</span>
              <p className="text-[#9B9BB4] text-sm text-center max-w-xs">{readerError}</p>
              <button
                onClick={closeReader}
                className="px-4 py-2 rounded-xl border border-[#FFB7C5] text-[#FFB7C5] text-sm hover:bg-[#FFB7C5] hover:text-white transition-all"
              >
                Kembali ke daftar
              </button>
            </div>
          )}

          {/* images — webtoon scroll vertikal */}
          {reader && !readerLoading && (
            <div className="flex flex-col items-center w-full">
              {reader.images.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-32 gap-3">
                  <span className="text-4xl">📭</span>
                  <p className="text-[#9B9BB4] text-sm">Gambar tidak ditemukan ~</p>
                  <p className="text-[#9B9BB4] text-[11px]">Mungkin chapter ini butuh akses langsung ke komiku</p>
                  <a
                    href={reader.chapter_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 px-4 py-2 rounded-xl border border-[#FFB7C5] text-[#FFB7C5] text-sm hover:bg-[#FFB7C5] hover:text-white transition-all"
                  >
                    Buka di Komiku →
                  </a>
                </div>
              ) : (
                <>
                  {reader.images.map((src, i) => (
                    <div key={i} className="w-full max-w-2xl relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Halaman ${i + 1}`}
                        className="w-full h-auto block"
                        loading={i < 3 ? "eager" : "lazy"}
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    </div>
                  ))}

                  {/* bottom nav */}
                  <div className="w-full max-w-2xl flex gap-3 p-4 mt-2">
                    <button
                      onClick={() => reader.prev_url && openReader(reader.prev_url)}
                      disabled={!reader.prev_url}
                      className="flex-1 py-3 rounded-2xl border border-white/10 text-[#FFB7C5] hover:bg-white/10 disabled:opacity-30 text-sm font-semibold transition-all"
                    >
                      ← Chapter Sebelumnya
                    </button>
                    <button
                      onClick={closeReader}
                      className="px-4 py-3 rounded-2xl border border-[#FFB7C5]/30 text-[#FFB7C5] hover:bg-[#FFB7C5]/10 text-sm transition-all"
                    >
                      ✕
                    </button>
                    <button
                      onClick={() => reader.next_url && openReader(reader.next_url)}
                      disabled={!reader.next_url}
                      className="flex-1 py-3 rounded-2xl border border-white/10 text-[#FFB7C5] hover:bg-white/10 disabled:opacity-30 text-sm font-semibold transition-all"
                    >
                      Chapter Berikutnya →
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══ MAIN VIEW — sembunyikan saat reader aktif ══ */}
      <div className={reader || readerLoading || readerError ? "hidden" : ""}>
      {/* ── HEADER ────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-[#F0E6EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">

          {/* logo */}
          <a href="/" className="shrink-0 select-none">
            <span className="text-xl font-black tracking-tight text-[#1A1A2E]">
              menga<span className="text-[#FF6B9D]">-dux</span>
            </span>
          </a>

          {/* search */}
          <div className="flex-1 max-w-md mx-auto relative">
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Cari manga..."
              className="w-full pl-9 pr-4 py-2 rounded-2xl border border-[#F0E6EC] bg-[#FAFAFA] text-sm text-[#1A1A2E] placeholder:text-[#9B9BB4] focus:outline-none focus:border-[#FFB7C5] focus:bg-white transition-all duration-150"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FFB7C5] text-sm pointer-events-none">
              {searching ? "⟳" : "✦"}
            </span>
            {query && (
              <button
                onClick={() => { setQuery(""); setSearchResults(null); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9B9BB4] hover:text-[#FF6B9D] text-xs transition-colors"
              >
                ✕
              </button>
            )}
          </div>

          {/* user + logout */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-2 bg-[#FFF0F5] rounded-2xl px-3 py-1.5 border border-[#F0E6EC]">
              <div className="w-6 h-6 rounded-full bg-[#FFB7C5] flex items-center justify-center text-white text-[11px] font-black shrink-0">
                {user?.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.photoURL} alt="" className="w-full h-full rounded-full object-cover" />
                ) : (
                  avatarLetter
                )}
              </div>
              <span className="text-[11px] font-medium text-[#2D2D44] max-w-[80px] truncate">
                {displayName}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-[#F0E6EC] hover:border-[#FFB7C5] hover:bg-[#FFF0F5] text-[#9B9BB4] hover:text-[#FF6B9D] text-xs font-medium transition-all duration-150 active:scale-95"
            >
              <span className="hidden sm:inline">Keluar</span>
              <span>↩</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">

        {/* ── TRENDING ──────────────────────────────── */}
        {!searchResults && trending.length > 0 && (
          <section>
            <div className="flex items-center gap-2 mb-4">
              <span className="w-1 h-5 rounded-full bg-[#FF6B9D] block" />
              <h2 className="text-sm font-bold text-[#1A1A2E] tracking-wide uppercase">
                Trending Sekarang
              </h2>
              <span className="text-[10px] text-[#9B9BB4] bg-[#FFF0F5] px-2 py-0.5 rounded-full border border-[#F0E6EC]">
                🔥 Hot
              </span>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory">
              {trending.map((m, i) => (
                <div key={`trending-${m.manga_id}-${i}`} className="snap-start">
                  <TrendingCard manga={m} idx={i} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── GRID LABEL ────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-1 h-5 rounded-full bg-[#FFB7C5] block" />
            <h2 className="text-sm font-bold text-[#1A1A2E] tracking-wide uppercase">
              {searchResults
                ? `Hasil "${query}" (${searchResults.length})`
                : "Manga Terbaru"}
            </h2>
          </div>
          {!searchResults && (
            <span className="text-[11px] text-[#9B9BB4]">{mangaList.length} manga</span>
          )}
        </div>

        {/* ── MANGA GRID ────────────────────────────── */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
            {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : displayList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <span className="text-4xl">🌸</span>
            <p className="text-sm text-[#9B9BB4]">
              {searchResults ? "Manga tidak ditemukan ~" : "Gagal memuat manga ~"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
            {displayList.map((m, i) => (
              <MangaCard key={`${m.manga_id}-${i}`} manga={m} />
            ))}
          </div>
        )}

        {/* ── LOAD MORE ─────────────────────────────── */}
        {!searchResults && !loading && mangaList.length > 0 && (
          <div className="flex justify-center pt-2 pb-4">
            <button
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="flex items-center gap-2 px-6 py-2.5 rounded-2xl border border-[#FFB7C5] text-[#FF6B9D] hover:bg-[#FFB7C5] hover:text-white text-sm font-semibold disabled:opacity-50 transition-all duration-150 active:scale-95"
            >
              {loadingMore ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  Memuat...
                </>
              ) : (
                "Muat Lebih Banyak ↓"
              )}
            </button>
          </div>
        )}
      </main>

      {/* ── FOOTER ────────────────────────────────── */}
      <footer className="bg-[#1A1A2E] mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <p className="text-white font-black text-lg tracking-tight">
                menga<span className="text-[#FF6B9D]">-dux</span>
              </p>
              <p className="text-[#9B9BB4] text-xs mt-1">
                Data manga bersumber dari{" "}
                <a
                  href="https://komiku.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#FFB7C5] hover:text-[#FF6B9D] transition-colors"
                >
                  komiku.org
                </a>
              </p>
            </div>

            <div className="flex flex-col items-center sm:items-end gap-1">
              <p className="text-[#9B9BB4] text-xs">
                dibuat dengan{" "}
                <span className="text-[#FF6B9D]">♡</span>
                {" "}oleh developer menga-dux
              </p>
              <p className="text-[#9B9BB4] text-[10px]">
                menga-dux tidak menyimpan konten manga, hanya metadata
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 text-center">
            <p className="text-[#9B9BB4] text-[10px]">
              © {new Date().getFullYear()} menga-dux · hak cipta konten milik masing-masing penerbit
            </p>
          </div>
        </div>
      </footer>

      </div>{/* end main view */}

      {/* scrollbar hide global */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}