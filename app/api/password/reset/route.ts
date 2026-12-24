import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { sha256hex } from "@/lib/mail";

export async function POST(request: Request) {
  const b = await request.json().catch(() => null);
  const token = typeof b?.token === "string" ? b.token : "";
  const password = typeof b?.password === "string" ? b.password : "";
  if (!/^[0-9a-f]{64}$/.test(token)) return NextResponse.json({ error: "링크가 올바르지 않습니다. 메일의 링크를 다시 눌러 주세요." }, { status: 400 });
  if (password.length < 8 || password.length > 100) return NextResponse.json({ error: "비밀번호는 8자 이상으로 정해 주세요." }, { status: 400 });
  const sql = db();
  // 한 번만 쓸 수 있도록 사용 처리와 확인을 한 번에 한다.
  const r = await sql`update password_resets set used_at = now()
    where token_hash = ${await sha256hex(token)} and used_at is null and expires_at > now() returning user_id`;
  if (!r.length) return NextResponse.json({ error: "링크가 만료되었거나 이미 사용되었습니다. 비밀번호 찾기를 다시 해 주세요." }, { status: 400 });
  await sql`update users set pw_hash = ${await hashPassword(password)} where id = ${r[0].user_id}`;
  await sql`delete from password_resets where user_id = ${r[0].user_id} and used_at is null`;
  return NextResponse.json({ ok: true });
}
