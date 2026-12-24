"use client";

import { useEffect, useState } from "react";
import "./extras.css";

type Ann = { id: number; title: string; body: string; active: boolean; created_at: string };
const JSON_HEAD = { "Content-Type": "application/json" };

export default function AdminPanel() {
  const [list, setList] = useState<Ann[]>([]);
  const [stats, setStats] = useState({ subscribers: 0, users: 0 });
  const [aTitle, setATitle] = useState("");
  const [aBody, setABody] = useState("");
  const [pTitle, setPTitle] = useState("하루 일기장");
  const [pBody, setPBody] = useState("");
  const [arm, setArm] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const r = await fetch("/api/admin/announcements");
    if (!r.ok) return setMsg("목록을 불러오지 못했습니다.");
    const j = await r.json();
    setList(j.list);
    setStats({ subscribers: j.subscribers, users: j.users });
  }
  useEffect(() => { load(); }, []);

  async function post() {
    setBusy(true);
    const r = await fetch("/api/admin/announcements", { method: "POST", headers: JSON_HEAD, body: JSON.stringify({ title: aTitle, body: aBody }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg(j.error || "공지를 올리지 못했습니다.");
    setATitle("");
    setABody("");
    setMsg("공지를 올렸습니다. 사용자가 앱을 열면 팝업으로 보입니다.");
    load();
  }

  async function toggle(a: Ann) {
    const r = await fetch("/api/admin/announcements", { method: "PATCH", headers: JSON_HEAD, body: JSON.stringify({ id: a.id, active: !a.active }) });
    if (!r.ok) return setMsg("공지 상태를 바꾸지 못했습니다.");
    load();
  }

  async function push() {
    if (!arm) {
      setArm(true);
      setTimeout(() => setArm(false), 4000);
      return;
    }
    setArm(false);
    setBusy(true);
    const r = await fetch("/api/admin/push", { method: "POST", headers: JSON_HEAD, body: JSON.stringify({ title: pTitle, body: pBody }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg(j.error || "알림을 보내지 못했습니다.");
    setPBody("");
    setMsg(`알림을 보냈습니다. 전체 ${j.total}대 중 ${j.sent}대 성공${j.removed ? `, 만료된 기기 ${j.removed}대 정리` : ""}${j.failed ? `, 실패 ${j.failed}대` : ""}.`);
    load();
  }

  return (
    <main className="app">
      <section className="view">
        <header className="masthead">
          <span className="eyebrow">하루 일기장</span>
          <h1>관리자</h1>
          <a className="link" href="/">← 일기장으로 돌아가기</a>
        </header>
        <p className="muted">가입한 사람 {stats.users}명 · 알림을 켠 기기 {stats.subscribers}대</p>
        {msg && <p className="notice" role="status">{msg}</p>}

        <div className="group">
          <h2>공지사항 (앱을 열면 팝업)</h2>
          <input className="field" placeholder="제목" maxLength={100} value={aTitle} onChange={(e) => setATitle(e.target.value)} aria-label="공지 제목" />
          <textarea className="field" rows={4} placeholder="내용" maxLength={2000} value={aBody} onChange={(e) => setABody(e.target.value)} aria-label="공지 내용" />
          <div className="row">
            <button className="btn primary" disabled={busy || !aTitle.trim() || !aBody.trim()} onClick={post}>공지 올리기</button>
          </div>
        </div>

        <div className="group">
          <h2>전체 알림 (푸시)</h2>
          <input className="field" placeholder="알림 제목" maxLength={60} value={pTitle} onChange={(e) => setPTitle(e.target.value)} aria-label="알림 제목" />
          <textarea className="field" rows={3} placeholder="알림 내용" maxLength={200} value={pBody} onChange={(e) => setPBody(e.target.value)} aria-label="알림 내용" />
          <div className="row">
            <button className="btn primary" disabled={busy || !pTitle.trim() || !pBody.trim()} onClick={push}>
              {arm ? `한 번 더 누르면 ${stats.subscribers}대에 보내기` : "알림 보내기"}
            </button>
          </div>
        </div>

        <div className="group">
          <h2>올린 공지</h2>
          {!list.length ? (
            <p className="muted">아직 올린 공지가 없습니다.</p>
          ) : (
            <div className="list">
              {list.map((a) => (
                <div className="item" key={a.id}>
                  <span className="item-date">{a.title}{a.active ? "" : " · 내림"}</span>
                  <span className="item-snip">{new Date(a.created_at).toLocaleString("ko-KR")} · {a.body}</span>
                  <div className="row">
                    <button className="btn" onClick={() => toggle(a)}>{a.active ? "내리기" : "다시 올리기"}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
