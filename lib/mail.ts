// Resend로 메일을 보낸다. 키가 없으면 false를 돌려준다.
export const APP_URL = "https://haru-diary-omega.vercel.app";
const FROM = "하루 일기장 <noreply@moducarpool.com>";

export async function sendMail(to: string, subject: string, html: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, text }),
  }).catch(() => null);
  return !!r?.ok;
}

export async function sha256hex(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
