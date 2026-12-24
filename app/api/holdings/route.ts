import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 && n < 1e13 ? n : null;
};
const deny = () => NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });

// 보유 주식 목록 (로그인한 본인 것만)
export async function GET() {
  const uid = await currentUserId();
  if (!uid) return deny();
  const rows = await db()`select id, name, qty::float8 as qty, buy::float8 as buy, cur::float8 as cur, target::float8 as target, memo
    from holdings where user_id = ${uid} order by created_at`;
  return NextResponse.json({ holdings: rows });
}

// 추가 또는 수정 (id가 있으면 수정)
export async function PUT(request: Request) {
  const uid = await currentUserId();
  if (!uid) return deny();
  const b = await request.json().catch(() => null);
  const name = typeof b?.name === "string" ? b.name.trim().slice(0, 40) : "";
  const qty = num(b?.qty), buy = num(b?.buy), cur = num(b?.cur);
  const target = b?.target === null || b?.target === "" || b?.target === undefined ? null : num(b.target);
  const memo = typeof b?.memo === "string" ? b.memo.slice(0, 200) : "";
  if (!name || qty === null || buy === null || cur === null || (b?.target != null && b.target !== "" && target === null))
    return NextResponse.json({ error: "종목명과 숫자를 확인해 주세요." }, { status: 400 });
  const sql = db();
  if (b?.id) {
    if (!UUID.test(b.id)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    const r = await sql`update holdings set name = ${name}, qty = ${qty}, buy = ${buy}, cur = ${cur}, target = ${target}, memo = ${memo}, updated_at = now()
      where id = ${b.id} and user_id = ${uid} returning id`;
    if (!r.length) return NextResponse.json({ error: "종목을 찾지 못했습니다." }, { status: 404 });
    return NextResponse.json({ id: b.id });
  }
  const r = await sql`insert into holdings (user_id, name, qty, buy, cur, target, memo) values (${uid}, ${name}, ${qty}, ${buy}, ${cur}, ${target}, ${memo}) returning id`;
  return NextResponse.json({ id: r[0].id });
}

export async function DELETE(request: Request) {
  const uid = await currentUserId();
  if (!uid) return deny();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  await db()`delete from holdings where id = ${id} and user_id = ${uid}`;
  return NextResponse.json({ ok: true });
}
