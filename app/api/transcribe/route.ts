import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";

// 선택 기능: OPENAI_API_KEY가 있을 때만 녹음 파일을 글로 바꾼다.
export async function POST(request: Request) {
  if (!(await currentUserId())) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  if (!process.env.OPENAI_API_KEY)
    return NextResponse.json({ error: "녹음 변환이 설정되지 않았습니다." }, { status: 503 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "녹음 파일이 없습니다." }, { status: 400 });
  if (file.size > 20 * 1024 * 1024)
    return NextResponse.json({ error: "녹음이 너무 깁니다. 더 짧게 나눠 주세요." }, { status: 400 });

  const body = new FormData();
  body.append("file", file, "voice.webm");
  body.append("model", "whisper-1");
  body.append("language", "ko");
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body,
  });
  if (!res.ok) return NextResponse.json({ error: "글로 바꾸지 못했습니다. 다시 녹음해 주세요." }, { status: 502 });
  const json = await res.json();
  return NextResponse.json({ text: json.text ?? "" });
}
