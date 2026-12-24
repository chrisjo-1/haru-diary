"use client";

import { useEffect, useState } from "react";

export default function ResetPage() {
  const [token, setToken] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => setToken(new URLSearchParams(location.search).get("token") ?? ""), []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (pw.length < 8) return setErr("비밀번호는 8자 이상으로 정해 주세요.");
    if (pw !== pw2) return setErr("두 비밀번호가 서로 다릅니다.");
    setBusy(true);
    const r = await fetch("/api/password/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password: pw }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (r?.ok) setDone(true);
    else setErr(j?.error ?? "바꾸지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    setBusy(false);
  }
  return (
    <main className="login">
      <span className="eyebrow">하루 일기장</span>
      <h1>새 비밀번호 정하기</h1>
      {done ? (
        <>
          <p role="status">비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.</p>
          <a className="btn primary" href="/login" style={{ justifyContent: "center" }}>로그인하러 가기</a>
        </>
      ) : (
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input className="field" style={{ boxSizing: "border-box", width: "100%" }} type="password" autoComplete="new-password" placeholder="새 비밀번호 (8자 이상)" value={pw} onChange={(e) => setPw(e.target.value)} aria-label="새 비밀번호" />
          <input className="field" style={{ boxSizing: "border-box", width: "100%" }} type="password" autoComplete="new-password" placeholder="새 비밀번호 확인" value={pw2} onChange={(e) => setPw2(e.target.value)} aria-label="새 비밀번호 확인" />
          <button className="btn primary" type="submit" disabled={busy || !token} style={{ justifyContent: "center" }}>{busy ? "바꾸는 중…" : "비밀번호 바꾸기"}</button>
          {!token && <p className="muted">메일에 있는 링크로 이 화면을 열어 주세요.</p>}
          {err && <p className="muted" role="alert">{err}</p>}
        </form>
      )}
    </main>
  );
}
