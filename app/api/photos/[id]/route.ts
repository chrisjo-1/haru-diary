import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { db } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const uid = await currentUserId();
  if (!uid) return new NextResponse(null, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse(null, { status: 404 });
  const rows = await db()`select mime, encode(data, 'base64') as b64 from photos where id = ${id}::uuid and user_id = ${uid}`;
  if (!rows.length) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(rows[0].b64 as string, "base64"), {
    headers: { "Content-Type": rows[0].mime as string, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
