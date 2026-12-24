"use client";

import { useState } from "react";

// 설정 > 계정: 비밀번호 변경, 로그아웃, 회원 탈퇴
export default function Account({ admin, logout, toast }: { admin: boolean; logout: () => Promise<void>; toast: (m: string) => void }) {
  const [open, setOpen] = useState<"" | "pw" | "bye">("");
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [next2, setNext2] = useState("");
  const [byePw, setByePw] = useState("");
  const [byeWord, setByeWord] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePw() {
    if (next.length < 8) return toast("새 비밀번호는 8자 이상으로 정해 주세요");
    if (next !== next2) return toast("새 비밀번호 두 칸이 서로 다릅니다");
    setBusy(true);
    const r = await fetch("/api/password/change", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current: cur, next }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return toast(j?.error ?? "바꾸지 못했습니다. 다시 시도해 주세요.");
    setCur(""); setNext(""); setNext2(""); setOpen("");
    toast("비밀번호를 바꿨습니다");
  }
  async function leave() {
    if (byeWord.trim() !== "탈퇴") return toast("확인 칸에 '탈퇴'를 입력해 주세요");
    setBusy(true);
    const r = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "탈퇴", password: byePw }) }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return toast(j?.error ?? "탈퇴하지 못했습니다. 다시 시도해 주세요.");
    try { localStorage.removeItem("haru-drafts"); } catch {}
    await logout();
  }

  return (
    <div className="group">
      <h2>계정</h2>
      <div className="row">
        <button className="btn" onClick={() => setOpen(open === "pw" ? "" : "pw")} aria-expanded={open === "pw"}>비밀번호 변경</button>
        <button className="btn" onClick={logout}>로그아웃</button>
        {admin && <a className="btn" href="/admin">관리자 화면</a>}
      </div>
      {open === "pw" && (
        <div className="acc-box">
          <input className="field" type="password" autoComplete="current-password" placeholder="지금 비밀번호" value={cur} onChange={(e) => setCur(e.target.value)} aria-label="지금 비밀번호" />
          <input className="field" type="password" autoComplete="new-password" placeholder="새 비밀번호 (8자 이상)" value={next} onChange={(e) => setNext(e.target.value)} aria-label="새 비밀번호" />
          <input className="field" type="password" autoComplete="new-password" placeholder="새 비밀번호 확인" value={next2} onChange={(e) => setNext2(e.target.value)} aria-label="새 비밀번호 확인" />
          <div className="row">
            <button className="btn primary" onClick={changePw} disabled={busy}>바꾸기</button>
            <button className="btn" onClick={() => setOpen("")}>취소</button>
          </div>
        </div>
      )}
      <button className="link acc-leave" onClick={() => setOpen(open === "bye" ? "" : "bye")} aria-expanded={open === "bye"}>회원 탈퇴</button>
      {open === "bye" && (
        <div className="acc-box warn">
          <p><strong>탈퇴하면 일기·사진·번역·주식 기록이 모두 지워지고 되살릴 수 없습니다.</strong></p>
          <p className="muted">남기고 싶은 일기는 먼저 위의 백업에서 파일로 내보내 두세요.</p>
          <input className="field" type="password" autoComplete="current-password" placeholder="비밀번호" value={byePw} onChange={(e) => setByePw(e.target.value)} aria-label="비밀번호" />
          <input className="field" placeholder="확인을 위해 '탈퇴'라고 입력" value={byeWord} onChange={(e) => setByeWord(e.target.value)} aria-label="확인 문구" />
          <div className="row">
            <button className="btn danger" onClick={leave} disabled={busy || byeWord.trim() !== "탈퇴"}>모두 지우고 탈퇴</button>
            <button className="btn" onClick={() => setOpen("")}>취소</button>
          </div>
        </div>
      )}
    </div>
  );
}
