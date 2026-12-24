"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      if (mode === "signup") {
        const r = await fetch("/api/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          setMsg(j.error || "가입하지 못했습니다. 잠시 뒤에 다시 시도해 주세요.");
          if (r.status === 409) setMode("login");
          return;
        }
      }
      const res = await signIn("email", { email, password, redirect: false });
      if (!res || res.error) {
        setMsg("이메일 또는 비밀번호가 맞지 않습니다.");
        return;
      }
      location.href = "/";
    } finally {
      setBusy(false);
    }
  }

  const tab = (m: "login" | "signup", label: string) => (
    <button type="button" className={`btn${mode === m ? " primary" : ""}`} aria-pressed={mode === m} onClick={() => { setMode(m); setMsg(""); }}>{label}</button>
  );

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
      <div className="row">{tab("login", "로그인")}{tab("signup", "회원가입")}</div>
      <label htmlFor="email" className="muted">이메일</label>
      <input id="email" className="field" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="password" className="muted">비밀번호{mode === "signup" ? " (8자 이상)" : ""}</label>
      <input id="password" className="field" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={mode === "signup" ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn primary" type="submit" disabled={busy} style={{ justifyContent: "center", padding: "12px 14px", marginTop: 4 }}>
        {busy ? "확인하는 중…" : mode === "signup" ? "가입하고 시작하기" : "로그인"}
      </button>
      <p className="muted" role="alert">{msg}</p>
      {mode === "signup" && <p className="muted">비밀번호를 잊으면 메일로 다시 정할 수 없습니다. 꼭 기억해 두세요.</p>}
    </form>
  );
}
