import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

/* ══════════════════════════════════════════════
   GET /api/crud?manga_id=xxx
   Ambil semua rating + rata-rata untuk 1 manga
══════════════════════════════════════════════ */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const manga_id = searchParams.get("manga_id");

  if (!manga_id) {
    return NextResponse.json(
      { error: "manga_id wajib diisi" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("mangadux")
    .select("id, manga_id, manga_title, user_id, user_email, rating, created_at, updated_at")
    .eq("manga_id", manga_id);

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  const total = data.length;
  const average =
    total > 0
      ? Math.round((data.reduce((sum, row) => sum + row.rating, 0) / total) * 10) / 10
      : 0;

  return NextResponse.json({
    manga_id,
    average_rating: average,
    total_ratings: total,
    ratings: data,
  });
}

/* ══════════════════════════════════════════════
   POST /api/crud
   Simpan rating baru
   Body: { manga_id, manga_title, user_id, user_email, rating }
══════════════════════════════════════════════ */
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { manga_id, manga_title, user_id, user_email, rating } = body;

  if (!manga_id || !manga_title || !user_id || !user_email || rating === undefined) {
    return NextResponse.json(
      { error: "manga_id, manga_title, user_id, user_email, rating wajib diisi" },
      { status: 400 }
    );
  }

  if (typeof rating !== "number" || rating < 1 || rating > 5) {
    return NextResponse.json(
      { error: "rating harus angka antara 1 sampai 5" },
      { status: 400 }
    );
  }

  /* cek dulu apakah user sudah pernah rating manga ini */
  const { data: existing } = await supabase
    .from("mangadux")
    .select("id")
    .eq("manga_id", manga_id)
    .eq("user_id", user_id)
    .single();

  if (existing) {
    return NextResponse.json(
      { error: "kamu sudah pernah rating manga ini, gunakan PATCH untuk update" },
      { status: 409 }
    );
  }

  const { data, error } = await supabase
    .from("mangadux")
    .insert({
      manga_id,
      manga_title,
      user_id,
      user_email,
      rating,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ message: "rating berhasil disimpan", data }, { status: 201 });
}

/* ══════════════════════════════════════════════
   PATCH /api/crud
   Update rating yang sudah ada
   Body: { manga_id, user_id, rating }
══════════════════════════════════════════════ */
export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const { manga_id, user_id, rating } = body;

  if (!manga_id || !user_id || rating === undefined) {
    return NextResponse.json(
      { error: "manga_id, user_id, rating wajib diisi" },
      { status: 400 }
    );
  }

  if (typeof rating !== "number" || rating < 1 || rating > 5) {
    return NextResponse.json(
      { error: "rating harus angka antara 1 sampai 5" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("mangadux")
    .update({
      rating,
      updated_at: new Date().toISOString(),
    })
    .eq("manga_id", manga_id)
    .eq("user_id", user_id)
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "rating tidak ditemukan, gunakan POST untuk membuat baru" },
      { status: 404 }
    );
  }

  return NextResponse.json({ message: "rating berhasil diupdate", data });
}