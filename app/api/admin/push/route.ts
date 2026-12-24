import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { sendToAll } from "@/lib/push";

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "관리자만 쓸 수 있습니다." }, { status: 403 });
  const b = await request.json().catch(() => null);
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 60) : "";
  const body = typeof b?.body === "string" ? b.body.trim().slice(0, 200) : "";
  if (!title || !body) return NextResponse.json({ error: "제목과 내용을 모두 써 주세요." }, { status: 400 });
  try {
    return NextResponse.json(await sendToAll({ title, body }));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "보내지 못했습니다." }, { status: 500 });
  }
}
