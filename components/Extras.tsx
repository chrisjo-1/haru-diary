"use client";

import { useEffect, useState } from "react";
import { enablePush, pushState } from "@/lib/pushClient";
import "./extras.css";

type Ann = { id: number; title: string; body: string; created_at: string };
const SEEN = "haru-ann-seen";
const ASKED = "haru-push-asked";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

// 앱을 열 때 새 공지를 팝업으로 보여 주고, 처음 한 번은 알림 받기를 묻는다.
export default function Extras() {
  const [ann, setAnn] = useState<Ann | null>(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/announcements").then((x) => (x.ok ? x.json() : null)).catch(() => null);
      const a: Ann | null = r?.announcement ?? null;
      if (a && get(SEEN) !== String(a.id)) setAnn(a);
      if (!get(ASKED) && (await pushState().catch(() => "unsupported")) === "off") setAsk(true);
    })();
  }, []);

  if (ann)
    return (
      <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="ann-title">
        <div className="modal">
          <span className="eyebrow">공지사항 · {new Date(ann.created_at).toLocaleDateString("ko-KR")}</span>
          <h2 id="ann-title">{ann.title}</h2>
          <p className="modal-body">{ann.body}</p>
          <button className="btn primary modal-ok" onClick={() => { set(SEEN, String(ann.id)); setAnn(null); }}>확인</button>
        </div>
      </div>
    );

  if (ask)
    return (
      <div className="sheet-ask" role="dialog" aria-label="알림 받기">
        <strong>공지와 새 소식을 알림으로 받을까요?</strong>
        <p className="muted">앱이 닫혀 있어도 휴대폰 알림으로 알려 드립니다. 설정에서 언제든 끌 수 있습니다.</p>
        <div className="row">
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await enablePush().catch(() => null);
              set(ASKED, "1");
              setBusy(false);
              setAsk(false);
            }}
          >
            알림 받기
          </button>
          <button className="btn" onClick={() => { set(ASKED, "1"); setAsk(false); }}>나중에</button>
        </div>
      </div>
    );

  return null;
}
