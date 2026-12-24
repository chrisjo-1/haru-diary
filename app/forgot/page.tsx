"use client";

import { useState } from "react";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");
    const r = await fetch("/api/password/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (r?.ok) setMsg(j?.message ?? "메일을 보냈습니다.");
    else setErr(j?.error ?? "보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    setBusy(false);
  }
  return (
    <main className="login">
      <span className="eyebrow">하루 일기장</span>
      <h1>비밀번호 찾기</h1>
      <p className="muted">가입한 이메일을 입력하면 새 비밀번호를 정하는 링크를 보내 드립니다.</p>
      {msg ? (
        <p role="status">{msg}</p>
      ) : (
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input className="field" style={{ boxSizing: "border-box", width: "100%" }} type="email" required autoComplete="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="이메일" />
          <button className="btn primary" type="submit" disabled={busy} style={{ justifyContent: "center" }}>{busy ? "보내는 중…" : "재설정 링크 받기"}</button>
          {err && <p className="muted" role="alert">{err}</p>}
        </form>
      )}
      <a className="link" href="/login" style={{ textAlign: "center", marginTop: 8 }}>← 로그인으로 돌아가기</a>
    </main>
  );
}
