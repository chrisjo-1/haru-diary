import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FORMATS = ["normal", "letter", "qa"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

// 일기 한 편을 저장한다. 글도 사진도 없으면 그날 일기를 지운다.
export async function PUT(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const b = await request.json().catch(() => null);
  if (!b || !/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? "") || typeof b.text !== "string" || b.text.length > 50000)
    return NextResponse.json({ error: "저장할 수 없는 내용입니다." }, { status: 400 });
  const photos: string[] = Array.isArray(b.photos) ? b.photos.filter((p: unknown) => typeof p === "string" && UUID.test(p)) : [];
  const tr = b.tr && typeof b.tr === "object" ? b.tr : {};
  // 일기 형식: 일반·편지(받는 사람)·질문(질문 문장)
  const m = b.meta && typeof b.meta === "object" ? b.meta : {};
  const meta = { format: FORMATS.includes(m.format) ? m.format : "normal", to: str(m.to, 40), q: str(m.q, 200) };
  const sql = db();
  if (!b.text.trim() && !photos.length) {
    await sql`delete from entries where user_id = ${uid} and date = ${b.date}`;
  } else {
    await sql`insert into entries (user_id, date, text, photos, tr, meta, updated_at)
      values (${uid}, ${b.date}, ${b.text}, ${photos}::text[], ${JSON.stringify(tr)}::jsonb, ${JSON.stringify(meta)}::jsonb, now())
      on conflict (user_id, date) do update set text = excluded.text, photos = excluded.photos, tr = excluded.tr, meta = excluded.meta, updated_at = now()`;
  }
  // 일기에서 빠진 사진은 함께 지운다.
  await sql`delete from photos where user_id = ${uid} and date = ${b.date} and not (id::text = any(${photos}::text[]))`;
  return NextResponse.json({ ok: true });
}
