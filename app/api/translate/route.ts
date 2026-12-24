import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { currentUserId } from "@/auth";
import { freeTranslate } from "@/lib/freeTranslate";
import { addFurigana } from "@/lib/furigana";

export const runtime = "nodejs";

const RULES: Record<string, string> = {
  en: "다음 한국어 일기를 자연스러운 영어 일기체로 번역하세요. 번역문만 출력하고 설명은 쓰지 마세요.",
  ja: "다음 한국어 일기를 자연스러운 일본어 일기체로 번역하세요. 번역문만 출력하고 설명은 쓰지 마세요.",
};

// Claude 키가 있으면 Claude로, 없으면 무료 번역으로 옮긴다. 일본어는 어느 쪽이든 독음을 붙인다.
export async function POST(request: Request) {
  if (!(await currentUserId())) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const { text, lang } = await request.json().catch(() => ({}));
  if (typeof text !== "string" || !text.trim() || !RULES[lang])
    return NextResponse.json({ error: "번역할 내용이 없습니다." }, { status: 400 });
  if (text.length > 6000)
    return NextResponse.json({ error: "일기가 너무 깁니다. 6,000자 이하만 번역할 수 있습니다." }, { status: 400 });

  let out: string;
  try {
    if (process.env.ANTHROPIC_API_KEY) {
      const res = await new Anthropic().messages.create({
        model: process.env.TRANSLATE_MODEL || "claude-haiku-4-5-20251001",
        max_tokens: 4096,
        system: RULES[lang],
        messages: [{ role: "user", content: text }],
      });
      out = res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
    } else {
      out = await freeTranslate(text, lang);
    }
  } catch (e) {
    const msg = e instanceof Error && /한도|번역하지/.test(e.message) ? e.message : "번역하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  if (lang === "ja") {
    try {
      out = await addFurigana(out);
    } catch {
      // 독음을 못 붙여도 번역문은 그대로 보여 준다.
    }
  }
  return NextResponse.json({ text: out });
}
