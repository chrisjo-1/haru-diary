import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const date = new URL(request.url).searchParams.get("date") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "날짜가 없습니다." }, { status: 400 });
  const mime = request.headers.get("content-type") ?? "";
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) return NextResponse.json({ error: "사진 파일만 올릴 수 있습니다." }, { status: 400 });
  const buf = Buffer.from(await request.arrayBuffer());
  if (!buf.length || buf.length > 1_500_000) return NextResponse.json({ error: "사진이 너무 큽니다." }, { status: 413 });
  const rows = await db()`insert into photos (user_id, date, mime, data)
    values (${uid}, ${date}, ${mime}, decode(${buf.toString("hex")}, 'hex')) returning id`;
  return NextResponse.json({ id: rows[0].id });
}
