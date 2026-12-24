import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

// 이 기기를 푸시 알림 받는 목록에 넣거나 뺀다.
export async function POST(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const b = await request.json().catch(() => null);
  if (!b || typeof b.endpoint !== "string" || !b.endpoint.startsWith("https://") || typeof b.keys?.p256dh !== "string" || typeof b.keys?.auth !== "string")
    return NextResponse.json({ error: "기기 정보가 올바르지 않습니다." }, { status: 400 });
  await db()`insert into push_subscriptions (endpoint, user_id, p256dh, auth) values (${b.endpoint}, ${uid}, ${b.keys.p256dh}, ${b.keys.auth})
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const b = await request.json().catch(() => null);
  if (typeof b?.endpoint === "string") await db()`delete from push_subscriptions where endpoint = ${b.endpoint} and user_id = ${uid}`;
  return NextResponse.json({ ok: true });
}
