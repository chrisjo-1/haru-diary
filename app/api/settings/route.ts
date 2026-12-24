import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

export async function PUT(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const b = await request.json().catch(() => null);
  const days: number[] = Array.isArray(b?.remind_days) ? b.remind_days.filter((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) : [];
  if (!b || !/^\d{2}:\d{2}$/.test(b.remind_time ?? "")) return NextResponse.json({ error: "설정 값이 올바르지 않습니다." }, { status: 400 });
  const tz = typeof b.tz === "string" && b.tz.length < 64 ? b.tz : "Asia/Seoul";
  const pin = typeof b.pin_hash === "string" ? b.pin_hash.slice(0, 128) : null;
  await db()`insert into settings (user_id, remind_on, remind_time, remind_days, tz, pin_hash)
    values (${uid}, ${!!b.remind_on}, ${b.remind_time}, ${days}::int[], ${tz}, ${pin})
    on conflict (user_id) do update set remind_on = excluded.remind_on, remind_time = excluded.remind_time,
      remind_days = excluded.remind_days, tz = excluded.tz, pin_hash = excluded.pin_hash`;
  return NextResponse.json({ ok: true });
}
