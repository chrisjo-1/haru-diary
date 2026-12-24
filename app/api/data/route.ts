import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

export async function GET() {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const sql = db();
  const [entries, settings] = await Promise.all([
    sql`select to_char(date, 'YYYY-MM-DD') as date, text, photos, tr, meta from entries where user_id = ${uid} order by date`,
    sql`select remind_on, remind_time, remind_days, pin_hash from settings where user_id = ${uid}`,
  ]);
  return NextResponse.json({ entries, settings: settings[0] ?? null });
}
