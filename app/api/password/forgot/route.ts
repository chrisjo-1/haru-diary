import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { normEmail, validEmail } from "@/lib/password";
import { APP_URL, sendMail, sha256hex } from "@/lib/mail";

// 비밀번호 재설정 메일. 가입 여부와 상관없이 같은 답을 준다(가입 여부를 알려주지 않기 위해).
const OK = "가입된 이메일이면 재설정 링크를 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요.";
export async function POST(request: Request) {
  const b = await request.json().catch(() => null);
  const email = normEmail(b?.email);
  if (!validEmail(email)) return NextResponse.json({ error: "이메일 주소를 확인해 주세요." }, { status: 400 });
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ error: "메일 발송 준비 중입니다. 잠시 뒤 다시 시도해 주세요." }, { status: 503 });
  const sql = db();
  const u = await sql`select id from users where email = ${email}`;
  if (!u.length) return NextResponse.json({ ok: true, message: OK });
  const recent = await sql`select count(*)::int as n from password_resets where user_id = ${u[0].id} and created_at > now() - interval '1 hour'`;
  if (recent[0].n >= 3) return NextResponse.json({ ok: true, message: OK });
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, "0")).join("");
  await sql`insert into password_resets (token_hash, user_id, expires_at) values (${await sha256hex(token)}, ${u[0].id}, now() + interval '30 minutes')`;
  const link = `${APP_URL}/reset?token=${token}`;
  await sendMail(
    email,
    "[하루 일기장] 비밀번호 재설정 안내",
    `<div style="font-family:sans-serif;line-height:1.6;color:#1c2233"><h2 style="margin:0 0 12px">비밀번호 재설정</h2><p>아래 버튼을 눌러 새 비밀번호를 정해 주세요. 링크는 <b>30분</b> 동안 한 번만 쓸 수 있습니다.</p><p><a href="${link}" style="display:inline-block;background:#2f4bd8;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">새 비밀번호 정하기</a></p><p style="color:#6a7288;font-size:13px">직접 요청하지 않았다면 이 메일은 무시하셔도 됩니다. 비밀번호는 바뀌지 않습니다.</p></div>`,
    `하루 일기장 비밀번호 재설정\n\n아래 링크에서 새 비밀번호를 정해 주세요 (30분 동안 한 번만 사용 가능).\n${link}\n\n직접 요청하지 않았다면 무시하셔도 됩니다.`,
  );
  return NextResponse.json({ ok: true, message: OK });
}
