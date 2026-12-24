import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

// 회원 탈퇴: 이 계정의 일기·사진·설정·주식·알림 구독을 모두 지운다.
export async function DELETE(request: Request) {
  const uid = await currentUserId();
  if (!uid) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const b = await request.json().catch(() => null);
  if (b?.confirm !== "탈퇴") return NextResponse.json({ error: "확인 칸에 '탈퇴'를 입력해 주세요." }, { status: 400 });
  const sql = db();
  if (uid.startsWith("email:")) {
    const u = await sql`select pw_hash from users where id = ${uid.slice(6)}`;
    if (!u.length || !(await verifyPassword(typeof b?.password === "string" ? b.password : "", u[0].pw_hash as string)))
      return NextResponse.json({ error: "비밀번호가 맞지 않습니다." }, { status: 400 });
  }
  await sql`delete from photos where user_id = ${uid}`;
  await sql`delete from entries where user_id = ${uid}`;
  await sql`delete from holdings where user_id = ${uid}`;
  await sql`delete from push_subscriptions where user_id = ${uid}`;
  await sql`delete from settings where user_id = ${uid}`;
  if (uid.startsWith("email:")) await sql`delete from users where id = ${uid.slice(6)}`;
  return NextResponse.json({ ok: true });
}
