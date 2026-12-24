// 키 없이 쓰는 무료 번역(MyMemory). 한 번에 500바이트까지만 받으므로 문장 단위로 나눠 보낸다.
const LIMIT = 450;

function chunks(text: string) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    if (!para.trim()) { out.push("\n"); continue; }
    let cur = "";
    for (const s of para.match(/[^.!?。！？]+[.!?。！？]*\s*/g) ?? [para]) {
      if (new TextEncoder().encode(cur + s).length > LIMIT && cur) { out.push(cur); cur = ""; }
      cur += s;
    }
    if (cur) out.push(cur);
    out.push("\n");
  }
  out.pop();
  return out;
}

export async function freeTranslate(text: string, lang: "en" | "ja") {
  let result = "";
  for (const part of chunks(text)) {
    if (part === "\n" || !part.trim()) { result += part === "\n" ? "\n" : ""; continue; }
    const url = new URL("https://api.mymemory.translated.net/get");
    url.searchParams.set("q", part.trim());
    url.searchParams.set("langpair", `ko|${lang}`);
    if (process.env.MYMEMORY_EMAIL) url.searchParams.set("de", process.env.MYMEMORY_EMAIL);
    const r = await fetch(url, { cache: "no-store" });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.responseStatus !== 200) {
      const quota = j?.responseStatus === 429 || /LIMIT/i.test(String(j?.responseDetails ?? ""));
      throw new Error(quota ? "오늘 무료 번역 한도를 다 썼습니다. 내일 다시 눌러 주세요." : "번역하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.");
    }
    result += (result && !result.endsWith("\n") ? " " : "") + String(j.responseData.translatedText).trim();
  }
  return result;
}
