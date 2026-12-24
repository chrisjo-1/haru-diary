import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function POST(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  if (!uid.startsWith("email:")) return NextResponse.json({ error: "이메일로 가입한 계정만 비밀번호를 바꿀 수 있습니다." }, { status: 400 });
  const b = await request.json().catch(() => null);
  const current = typeof b?.current === "string" ? b.current : "";
  const next = typeof b?.next === "string" ? b.next : "";
  if (next.length < 8 || next.length > 100) return NextResponse.json({ error: "새 비밀번호는 8자 이상으로 정해 주세요." }, { status: 400 });
  const sql = db();
  const id = uid.slice(6);
  const u = await sql`select pw_hash from users where id = ${id}`;
  if (!u.length || !(await verifyPassword(current, u[0].pw_hash as string)))
    return NextResponse.json({ error: "지금 비밀번호가 맞지 않습니다." }, { status: 400 });
  await sql`update users set pw_hash = ${await hashPassword(next)} where id = ${id}`;
  return NextResponse.json({ ok: true });
}
