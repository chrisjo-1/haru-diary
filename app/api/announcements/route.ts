import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// 가장 최근에 올린 공지 하나. 앱을 열 때 팝업으로 보여 준다.
export async function GET() {
  const rows = await db()`select id, title, body, created_at from announcements where active order by created_at desc limit 1`;
  return NextResponse.json({ announcement: rows[0] ?? null });
}
