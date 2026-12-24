import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, normEmail, validEmail } from "@/lib/password";

export async function POST(request: Request) {
  const b = await request.json().catch(() => null);
  const email = normEmail(b?.email);
  const password = typeof b?.password === "string" ? b.password : "";
  if (!validEmail(email)) return NextResponse.json({ error: "이메일 주소를 확인해 주세요." }, { status: 400 });
  if (password.length < 8 || password.length > 100)
    return NextResponse.json({ error: "비밀번호는 8자 이상으로 정해 주세요." }, { status: 400 });
  const rows = await db()`insert into users (email, pw_hash) values (${email}, ${await hashPassword(password)})
    on conflict (email) do nothing returning id`;
  if (!rows.length) return NextResponse.json({ error: "이미 가입된 이메일입니다. 로그인해 주세요." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
