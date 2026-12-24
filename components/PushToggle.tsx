"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, pushState, type PushState } from "@/lib/pushClient";

const TEXT: Record<PushState, string> = {
  on: "이 기기에서 공지와 새 소식 알림을 받고 있습니다.",
  off: "알림이 꺼져 있습니다. 켜면 공지와 새 소식을 앱이 닫혀 있어도 받을 수 있습니다.",
  denied: "브라우저에서 이 사이트의 알림이 차단되어 있습니다. 브라우저 설정에서 알림을 허용한 뒤 다시 켜 주세요.",
  unsupported: "이 브라우저는 푸시 알림을 지원하지 않습니다.",
  "needs-install": "아이폰은 공유 버튼에서 '홈 화면에 추가'로 설치한 앱에서만 알림을 받을 수 있습니다.",
};

export default function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { pushState().then(setState).catch(() => setState("unsupported")); }, []);
  async function run(fn: () => Promise<PushState>) {
    setBusy(true);
    setErr("");
    try { setState(await fn()); } catch { setErr("알림을 설정하지 못했습니다. 다시 눌러 주세요."); }
    setBusy(false);
  }
  if (!state) return <p className="muted">알림 상태를 확인하는 중…</p>;
  return (
    <>
      <p className="muted">{TEXT[state]}</p>
      {(state === "on" || state === "off") && (
        <div className="row">
          {state === "on" ? (
            <button className="btn" disabled={busy} onClick={() => run(disablePush)}>알림 끄기</button>
          ) : (
            <button className="btn primary" disabled={busy} onClick={() => run(enablePush)}>알림 켜기</button>
          )}
        </div>
      )}
      {err && <p className="muted" role="alert">{err}</p>}
    </>
  );
}
