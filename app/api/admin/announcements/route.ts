import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

const deny = () => NextResponse.json({ error: "관리자만 쓸 수 있습니다." }, { status: 403 });

export async function GET() {
  if (!(await isAdmin())) return deny();
  const sql = db();
  const [list, subs, users] = await Promise.all([
    sql`select id, title, body, active, created_at from announcements order by created_at desc limit 50`,
    sql`select count(*)::int as n from push_subscriptions`,
    sql`select count(*)::int as n from users`,
  ]);
  return NextResponse.json({ list, subscribers: subs[0].n, users: users[0].n });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return deny();
  const b = await request.json().catch(() => null);
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 100) : "";
  const body = typeof b?.body === "string" ? b.body.trim().slice(0, 2000) : "";
  if (!title || !body) return NextResponse.json({ error: "제목과 내용을 모두 써 주세요." }, { status: 400 });
  const rows = await db()`insert into announcements (title, body) values (${title}, ${body}) returning id`;
  return NextResponse.json({ id: rows[0].id });
}

export async function PATCH(request: Request) {
  if (!(await isAdmin())) return deny();
  const b = await request.json().catch(() => null);
  if (!Number.isInteger(b?.id) || typeof b?.active !== "boolean") return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  await db()`update announcements set active = ${b.active} where id = ${b.id}`;
  return NextResponse.json({ ok: true });
}
