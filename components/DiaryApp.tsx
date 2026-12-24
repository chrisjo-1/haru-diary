"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import PushToggle from "@/components/PushToggle";
import Account from "@/components/Account";
import "./formats.css";

type Tr = { src: string; text: string };
type Fmt = "normal" | "letter" | "qa";
type Meta = { format: Fmt; to: string; q: string };
type Entry = { date: string; text: string; photos: string[]; tr: Record<string, Tr>; meta?: Meta };
type Settings = { remind_on: boolean; remind_time: string; remind_days: number[]; pin_hash: string | null };
type Tab = "write" | "cal" | "search" | "stock" | "set";

// 주식 탭은 누를 때만 불러온다 (일기 첫 화면 속도 유지)
const Stocks = dynamic(() => import("@/components/Stocks"), { ssr: false, loading: () => <p className="muted">불러오는 중…</p> });

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const longDate = (k: string) => {
  const d = fromKey(k);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일`;
};
const todayKey = () => keyOf(new Date());
const filled = (e?: Entry) => !!e && (e.text.trim() !== "" || e.photos.length > 0);

const PROMPTS = [
  "오늘 가장 오래 기억하고 싶은 장면은 무엇인가요?", "오늘 나를 웃게 한 일은 무엇이었나요?", "오늘 누구와 어떤 이야기를 나눴나요?",
  "오늘 먹은 것 중에 가장 맛있었던 것은?", "오늘 미뤄 둔 일이 있다면, 왜 미뤘을까요?", "오늘 새로 알게 된 것 하나를 적어 보세요.",
  "오늘의 나에게 점수를 준다면 몇 점인가요? 이유는?", "지금 가장 마음에 걸리는 일은 무엇인가요?", "오늘 고마웠던 사람에게 한마디를 남긴다면?",
  "오늘 하루를 한 문장으로 줄인다면?", "내일의 나에게 부탁하고 싶은 일은?", "오늘 돈이나 시간을 가장 잘 쓴 곳은 어디였나요?",
  "요즘 자주 떠오르는 생각은 무엇인가요?", "오늘 날씨는 어땠고, 기분에 어떤 영향을 줬나요?", "오늘 포기하지 않고 해낸 작은 일은?",
  "오늘 다시 할 수 있다면 다르게 하고 싶은 일은?", "최근에 들은 말 중 마음에 남은 말은?", "오늘 걸은 길에서 눈에 띈 것은 무엇이었나요?",
  "지금 가장 기다리고 있는 일은 무엇인가요?", "오늘 내 몸 상태는 어땠나요?", "오늘 누군가에게 도움이 된 순간이 있었나요?",
  "요즘 나를 가장 지치게 하는 것은?", "오늘 들은 노래나 본 영상 중 기억나는 것은?", "일 년 전 오늘의 나는 무엇을 하고 있었을까요?",
  "오늘 내린 결정 중 가장 중요한 것은?", "오늘 하루 중 가장 조용했던 시간은 언제였나요?", "요즘 배우고 싶은 것이 있다면?",
  "오늘 스스로를 칭찬해 줄 만한 일은?", "이번 주에 꼭 하고 싶은 일 한 가지는?", "오늘 잠들기 전에 내려놓고 싶은 걱정은?",
  "오늘 집에 돌아오는 길에 무슨 생각을 했나요?",
];
const questionOf = (k: string) => {
  const d = fromKey(k);
  const doy = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 864e5);
  return PROMPTS[doy % PROMPTS.length];
};

const FORMATS: { id: Fmt; name: string; hint: string; icon: ReactNode }[] = [
  { id: "normal", name: "일기", hint: "오늘 하루는 어땠나요?", icon: <path d="M5 4h11l3 3v13H5zM8.5 10h7M8.5 14h7" /> },
  { id: "letter", name: "편지", hint: "전하고 싶은 이야기를 적어 보세요.", icon: <><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M4 7l8 6 8-6" /></> },
  { id: "qa", name: "질문", hint: "떠오르는 대로 답해 보세요.", icon: <><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 114 2c-.9.6-1.6 1.1-1.6 2.2M12 16.8v.2" /></> },
];
const LAST_FMT = "haru-last-format";
const lastFormat = (): Fmt => {
  try {
    const v = localStorage.getItem(LAST_FMT);
    return v === "letter" || v === "qa" ? v : "normal";
  } catch {
    return "normal";
  }
};
const metaOf = (k: string, e?: Entry): Meta =>
  e?.meta ? { format: e.meta.format ?? "normal", to: e.meta.to ?? "", q: e.meta.q || questionOf(k) }
    : { format: e ? "normal" : lastFormat(), to: "", q: questionOf(k) };
const sameMeta = (a: Meta | undefined, b: Meta) => (a?.format ?? "normal") === b.format && (a?.to ?? "") === b.to && (a?.q ?? "") === b.q;

// 저장 못 한 글을 휴대폰에 임시 보관한다 (인터넷이 끊겨도 글이 사라지지 않게)
type Draft = { text: string; meta: Meta; at: number };
const DRAFTS = "haru-drafts";
const readDrafts = (): Record<string, Draft> => {
  try { return JSON.parse(localStorage.getItem(DRAFTS) || "{}"); } catch { return {}; }
};
const putDraft = (k: string, d: Draft | null) => {
  try {
    const all = readDrafts();
    if (d) all[k] = d; else delete all[k];
    localStorage.setItem(DRAFTS, JSON.stringify(all));
  } catch {}
};

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("haru|" + s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// 漢字（かんじ） 꼴을 독음이 위에 붙는 표기로 바꾼다.
function Ruby({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /([一-鿿々ヶ]+)[（(]([ぁ-ゖー]+)[）)]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<ruby key={m.index}>{m[1]}<rt>{m[2]}</rt></ruby>);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

function Marked({ text, q }: { text: string; q: string }) {
  const parts: ReactNode[] = [];
  const low = text.toLowerCase();
  const lq = q.toLowerCase();
  let i = 0;
  for (;;) {
    const j = low.indexOf(lq, i);
    if (j < 0) break;
    parts.push(text.slice(i, j), <mark key={j}>{text.slice(j, j + q.length)}</mark>);
    i = j + q.length;
  }
  parts.push(text.slice(i));
  return <>{parts}</>;
}

// 빈 화면에 쓰는 작은 선 그림 (밝은 테마, 추가 파일 없음)
function Doodle({ kind }: { kind: "book" | "search" }) {
  return (
    <svg className="doodle" viewBox="0 0 120 96" aria-hidden="true">
      {kind === "book" ? (
        <>
          <path d="M22 26c12-6 26-6 38 2 12-8 26-8 38-2v48c-12-6-26-6-38 2-12-8-26-8-38-2z" />
          <path d="M60 28v48" />
          <circle cx="40" cy="48" r="1.6" className="fill" /><circle cx="50" cy="48" r="1.6" className="fill" />
          <path d="M41 55c2.5 3 6.5 3 9 0" />
          <path d="M72 44h14M72 52h14M72 60h9" className="soft" />
          <path d="M96 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" className="spark" />
          <path d="M16 12l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" className="spark" />
        </>
      ) : (
        <>
          <circle cx="52" cy="44" r="22" />
          <path d="M68 60l18 18" />
          <path d="M43 41c1.5-2 4.5-2 6 0M55 41c1.5-2 4.5-2 6 0" />
          <path d="M47 52c3 2 7 2 10 0" />
          <path d="M88 20h8l-8 9h8M98 8h5l-5 6h5" className="soft" />
        </>
      )}
    </svg>
  );
}

const JSON_HEAD = { "Content-Type": "application/json" };
async function api<T = { ok: true }>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const r = await fetch(path, init);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}
const putRemote = (e: Entry) => api("/api/entries", { method: "PUT", headers: JSON_HEAD, body: JSON.stringify(e) });
const uploadPhoto = (date: string, blob: Blob) =>
  api<{ id: string }>(`/api/photos?date=${date}`, { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob });

function shrink(file: File): Promise<Blob> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onerror = rej;
    im.onload = () => {
      const s = Math.min(1, 1280 / Math.max(im.width, im.height));
      const c = document.createElement("canvas");
      c.width = Math.round(im.width * s);
      c.height = Math.round(im.height * s);
      c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? res(b) : rej(new Error("blob"))), "image/jpeg", 0.75);
    };
    im.src = url;
  });
}

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = rej;
    fr.readAsDataURL(b);
  });

export default function DiaryApp({ recordEnabled, logout, admin = false }: { recordEnabled: boolean; logout: () => Promise<void>; admin?: boolean }) {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const entriesRef = useRef(entries);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("write");
  const [cur, setCur] = useState(todayKey);
  const curRef = useRef(cur);
  const [fromCal, setFromCal] = useState(false);
  const [text, setText] = useState("");
  const textRef = useRef("");
  const [meta, setMetaState] = useState<Meta>(() => ({ format: "normal", to: "", q: questionOf(todayKey()) }));
  const metaRef = useRef(meta);
  const [status, setStatus] = useState("불러오는 중…");
  const [settings, setSettings] = useState<Settings>({ remind_on: false, remind_time: "22:00", remind_days: [0, 1, 2, 3, 4, 5, 6], pin_hash: null });
  const [locked, setLocked] = useState(false);
  const [lockMsg, setLockMsg] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [armDel, setArmDel] = useState(false);
  const [trBusy, setTrBusy] = useState<"en" | "ja" | null>(null);
  const [cal, setCal] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [q, setQ] = useState("");
  const [qTr, setQTr] = useState(false);
  const [dismissed, setDismissed] = useState("");
  const [tick, setTick] = useState(0);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [pinNew, setPinNew] = useState("");
  const [view, setView] = useState<number | null>(null);
  const [armPhotoDel, setArmPhotoDel] = useState(false);
  const [stamp, setStamp] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recog = useRef<{ stop: () => void } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const backupInput = useRef<HTMLInputElement>(null);
  const lockInput = useRef<HTMLInputElement>(null);

  const toast = (m: string) => {
    setToastMsg(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), 2800);
  };
  const putEntry = (k: string, e: Entry | null) => {
    const n = { ...entriesRef.current };
    if (e) n[k] = e;
    else delete n[k];
    entriesRef.current = n;
    setEntries(n);
  };
  const writeText = (v: string) => {
    textRef.current = v;
    setText(v);
  };
  const writeMeta = (m: Meta) => {
    metaRef.current = m;
    setMetaState(m);
  };

  /* ---------- 불러오기 ---------- */
  useEffect(() => {
    writeMeta(metaOf(curRef.current));
    (async () => {
      const d = await api<{ entries: Entry[]; settings: Settings | null }>("/api/data");
      if (!d) {
        setStatus("일기를 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.");
        return;
      }
      const map: Record<string, Entry> = {};
      for (const r of d.entries) map[r.date] = { ...r, photos: r.photos ?? [], tr: r.tr ?? {}, meta: r.meta && r.meta.format ? r.meta : undefined };
      entriesRef.current = map;
      setEntries(map);
      if (d.settings) {
        setSettings(d.settings);
        if (d.settings.pin_hash && sessionStorage.getItem("haru-unlocked") !== "1") setLocked(true);
      }
      writeText(map[curRef.current]?.text ?? "");
      writeMeta(metaOf(curRef.current, map[curRef.current]));
      setStatus(map[curRef.current] ? "저장됨" : "");
      setReady(true);
      // 지난번에 저장하지 못한 글이 있으면 되살려서 저장한다.
      let saved = 0;
      for (const [k, dr] of Object.entries(readDrafts())) {
        if (!dr?.text?.trim() || Date.now() - dr.at > 7 * 864e5 || map[k]?.text === dr.text) { putDraft(k, null); continue; }
        const e: Entry = { date: k, text: dr.text, photos: map[k]?.photos ?? [], tr: map[k]?.tr ?? {}, meta: dr.meta };
        if (k === curRef.current) { writeText(dr.text); writeMeta(metaOf(k, e)); }
        if (await persist(e)) { putDraft(k, null); saved++; if (k === curRef.current) setStatus("저장됨"); }
        else if (k === curRef.current) setStatus("임시 보관된 글 · 인터넷이 연결되면 저장됩니다");
      }
      if (saved) toast(`저장하지 못했던 일기 ${saved}편을 저장했어요`);
    })();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const iv = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- 저장 ---------- */
  async function saveNow(): Promise<boolean> {
    if (timer.current) clearTimeout(timer.current);
    if (!ready) return false;
    const k = curRef.current;
    const t = textRef.current;
    const mt = metaRef.current;
    const prev = entriesRef.current[k];
    if (prev ? prev.text === t && sameMeta(prev.meta, mt) : t.trim() === "") { putDraft(k, null); return true; }
    const next: Entry = { date: k, text: t, photos: prev?.photos ?? [], tr: prev?.tr ?? {}, meta: mt };
    const empty = !filled(next);
    putEntry(k, empty ? null : next);
    if (!(await putRemote(next))) {
      putEntry(k, prev ?? null);
      putDraft(k, { text: t, meta: mt, at: Date.now() });
      if (k === curRef.current) setStatus("저장하지 못했습니다 · 휴대폰에 임시 보관했고, 인터넷이 연결되면 다시 저장합니다.");
      return false;
    }
    if (readDrafts()[k]?.text === t) putDraft(k, null);
    if (k === curRef.current && textRef.current === t) setStatus(empty ? "" : "저장됨");
    return true;
  }
  async function persist(e: Entry) {
    putEntry(e.date, filled(e) ? e : null);
    return !!(await putRemote(e));
  }
  function schedule() {
    putDraft(curRef.current, { text: textRef.current, meta: metaRef.current, at: Date.now() });
    setStatus("쓰는 중");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, 900);
  }
  function onType(v: string) {
    writeText(v);
    schedule();
  }
  function changeMeta(patch: Partial<Meta>) {
    const m = { ...metaRef.current, ...patch };
    writeMeta(m);
    if (patch.format) {
      try { localStorage.setItem(LAST_FMT, patch.format); } catch {}
    }
    if (entriesRef.current[curRef.current] || textRef.current.trim()) schedule();
  }
  function otherQuestion() {
    const now = metaRef.current.q;
    let next = now;
    while (next === now) next = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
    changeMeta({ q: next });
  }
  async function openDate(k: string, viaCal: boolean) {
    await saveNow();
    stopVoice();
    curRef.current = k;
    setCur(k);
    setFromCal(viaCal);
    writeText(entriesRef.current[k]?.text ?? "");
    writeMeta(metaOf(k, entriesRef.current[k]));
    setStatus(entriesRef.current[k] ? "저장됨" : "");
    setArmDel(false);
    setView(null);
    setStamp(0);
    setTab("write");
    window.scrollTo(0, 0);
  }
  async function go(t: Tab) {
    if (t === "write") return openDate(todayKey(), false);
    await saveNow();
    stopVoice();
    setStamp(0);
    setTab(t);
    window.scrollTo(0, 0);
  }
  async function removeEntry() {
    if (!armDel) {
      setArmDel(true);
      setTimeout(() => setArmDel(false), 3500);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    const e = entriesRef.current[cur];
    putEntry(cur, null);
    writeText("");
    setArmDel(false);
    if (!(await putRemote({ date: cur, text: "", photos: [], tr: {} }))) {
      if (e) putEntry(cur, e);
      writeText(e?.text ?? "");
      toast("삭제하지 못했습니다. 다시 눌러 주세요.");
      return;
    }
    setStatus("");
    toast("삭제했습니다");
  }

  /* ---------- 사진 ---------- */
  async function addPhotos(files: File[]) {
    if (!files.length || !(await saveNow())) return;
    const k = curRef.current;
    setStatus("사진 올리는 중…");
    const added: string[] = [];
    for (const f of files) {
      const r = await shrink(f).then((blob) => uploadPhoto(k, blob)).catch(() => null);
      if (r) added.push(r.id);
      else toast("이 사진은 올리지 못했습니다. 다른 사진으로 시도해 주세요.");
    }
    const base = entriesRef.current[k] ?? { date: k, text: textRef.current, photos: [], tr: {}, meta: metaRef.current };
    const ok = await persist({ ...base, photos: [...base.photos, ...added] });
    setStatus(ok ? "저장됨" : "사진을 일기에 붙이지 못했습니다. 다시 올려 주세요.");
  }
  async function removePhoto(path: string) {
    const e = entriesRef.current[cur];
    if (!e) return;
    if (!(await persist({ ...e, photos: e.photos.filter((p) => p !== path) }))) toast("사진을 지우지 못했습니다");
  }

  async function photoFile(p: string, i: number) {
    const r = await fetch(`/api/photos/${p}`);
    if (!r.ok) throw new Error("photo");
    const blob = await r.blob();
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `하루일기-${curRef.current}-${i + 1}.${ext}`, { type: blob.type || "image/jpeg" });
  }
  // 휴대폰에서는 공유 창(사진 앱에 저장)을, 컴퓨터에서는 파일 다운로드를 쓴다.
  async function savePhotos(list: { p: string; i: number }[]) {
    try {
      const files = await Promise.all(list.map(({ p, i }) => photoFile(p, i)));
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && nav.canShare?.({ files })) {
        try {
          await navigator.share({ files });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      for (const f of files) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(f);
        a.download = f.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        await new Promise((r) => setTimeout(r, 300));
      }
      toast(files.length > 1 ? `사진 ${files.length}장을 저장했습니다` : "사진을 저장했습니다");
    } catch {
      toast("사진을 저장하지 못했습니다. 다시 눌러 주세요.");
    }
  }
  useEffect(() => {
    if (view === null) return;
    const n = entriesRef.current[curRef.current]?.photos.length ?? 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setView(null);
      if (e.key === "ArrowLeft") setView((v) => (v !== null && v > 0 ? v - 1 : v));
      if (e.key === "ArrowRight") setView((v) => (v !== null && v < n - 1 ? v + 1 : v));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);
  useEffect(() => setArmPhotoDel(false), [view]);
  // 인터넷이 다시 연결되면 보관 중인 글을 저장한다.
  useEffect(() => {
    if (!ready) return;
    const on = () => { if (readDrafts()[curRef.current]) saveNow(); };
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  /* ---------- 번역 ---------- */
  async function translate(lang: "en" | "ja") {
    if (trBusy || !ready) return;
    if (!textRef.current.trim()) return toast("번역할 일기를 먼저 써 주세요");
    if (!(await saveNow())) return;
    const k = curRef.current;
    const e = entriesRef.current[k];
    if (!e) return;
    if (e.tr[lang]?.src === e.text) return toast("이미 번역되어 아래에 저장되어 있습니다");
    setTrBusy(lang);
    try {
      const res = await fetch("/api/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: e.text, lang }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      const latest = entriesRef.current[k] ?? e;
      await persist({ ...latest, tr: { ...latest.tr, [lang]: { src: e.text, text: json.text } } });
    } catch (err) {
      toast((err as Error).message || "번역하지 못했습니다. 다시 눌러 주세요.");
    }
    setTrBusy(null);
  }

  /* ---------- 음성 입력 ---------- */
  const speechOk = typeof window !== "undefined" && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window);
  function stopVoice() {
    recog.current?.stop();
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }
  function toggleDictation() {
    if (listening) return stopVoice();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const W = window as any;
    const R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R) return toast("이 브라우저는 받아쓰기를 지원하지 않습니다. 크롬이나 사파리에서 열어 주세요.");
    const r = new R();
    r.lang = "ko-KR";
    r.continuous = true;
    r.interimResults = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onresult = (ev: any) => {
      let add = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) add += ev.results[i][0].transcript;
      add = add.trim();
      if (add) onType(textRef.current + (textRef.current && !/\s$/.test(textRef.current) ? " " : "") + add);
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onerror = (ev: any) => {
      if (ev.error === "not-allowed") toast("마이크 사용을 허용해야 받아쓸 수 있습니다");
    };
    r.onend = () => { setListening(false); recog.current = null; };
    try { r.start(); recog.current = r; setListening(true); } catch { toast("받아쓰기를 시작하지 못했습니다"); }
  }
  async function toggleRecord() {
    if (recording) return stopVoice();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        recorder.current = null;
        setStatus("녹음을 글로 바꾸는 중…");
        const form = new FormData();
        form.append("file", new Blob(chunks, { type: rec.mimeType }));
        try {
          const res = await fetch("/api/transcribe", { method: "POST", body: form });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error);
          if (json.text) onType(textRef.current + (textRef.current ? "\n" : "") + json.text.trim());
          else setStatus("");
        } catch (err) {
          setStatus("");
          toast((err as Error).message || "글로 바꾸지 못했습니다");
        }
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
    } catch {
      toast("마이크 사용을 허용해야 녹음할 수 있습니다");
    }
  }

  /* ---------- 설정 ---------- */
  async function saveSettings(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    const ok = !!(await api("/api/settings", { method: "PUT", headers: JSON_HEAD, body: JSON.stringify({ ...next, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul" }) }));
    if (!ok) toast("설정을 저장하지 못했습니다");
    return ok;
  }
  async function setPin() {
    if (!/^\d{4,6}$/.test(pinNew)) return toast("숫자 4~6자리로 입력해 주세요");
    if (await saveSettings({ pin_hash: await sha(pinNew) })) {
      sessionStorage.setItem("haru-unlocked", "1");
      setPinNew("");
      toast("비밀번호를 설정했습니다");
    }
  }
  async function unlock() {
    if ((await sha(lockInput.current?.value ?? "")) === settings.pin_hash) {
      sessionStorage.setItem("haru-unlocked", "1");
      setLocked(false);
      setLockMsg("");
    } else setLockMsg("비밀번호가 맞지 않습니다.");
  }

  /* ---------- 백업 ---------- */
  async function exportBackup() {
    await saveNow();
    toast("백업 파일을 만드는 중…");
    const list = Object.values(entriesRef.current);
    const photos: { path: string; data: string }[] = [];
    for (const e of list)
      for (const p of e.photos) {
        const r = await fetch(`/api/photos/${p}`).catch(() => null);
        if (r?.ok) photos.push({ path: p, data: await blobToDataUrl(await r.blob()) });
      }
    const blob = new Blob([JSON.stringify({ app: "haru-diary", version: 2, exportedAt: new Date().toISOString(), entries: list, photos })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `하루일기장-백업-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("백업 파일을 내보냈습니다");
  }
  async function exportAs(kind: "docx" | "xlsx" | "txt") {
    await saveNow();
    const list = Object.values(entriesRef.current);
    if (!list.length) return toast("내보낼 일기가 아직 없습니다");
    try {
      const m = await import("@/lib/exportFiles");
      const blob = kind === "docx" ? m.toDocx(list) : kind === "xlsx" ? m.toXlsx(list) : m.toTxt(list);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `하루일기장-${todayKey()}.${kind}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast(`${kind === "docx" ? "워드" : kind === "xlsx" ? "엑셀" : "텍스트"} 파일로 내보냈습니다`);
    } catch {
      toast("파일을 만들지 못했습니다. 다시 눌러 주세요.");
    }
  }
  async function importBackup(file: File) {
    let d: { entries?: Partial<Entry>[]; photos?: { path?: string; id?: string; data: string }[] };
    try { d = JSON.parse(await file.text()); } catch { return toast("백업 파일을 읽지 못했습니다. 하루 일기장에서 내보낸 .json 파일인지 확인해 주세요."); }
    if (!d || !Array.isArray(d.entries)) return toast("하루 일기장 백업 파일이 아닙니다");
    toast("가져오는 중…");
    const src: Record<string, string> = {};
    for (const p of d.photos ?? []) if ((p.path ?? p.id) && p.data) src[(p.path ?? p.id)!] = p.data;
    let n = 0;
    for (const e of d.entries) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? "")) continue;
      const ids: string[] = [];
      for (const old of e.photos ?? []) {
        if (!src[old]) continue;
        const r = await fetch(src[old]).then((x) => x.blob()).then((b) => uploadPhoto(e.date!, b)).catch(() => null);
        if (r) ids.push(r.id);
      }
      if (await persist({ date: e.date!, text: String(e.text ?? ""), photos: ids, tr: e.tr ?? {}, meta: e.meta })) n++;
    }
    writeText(entriesRef.current[curRef.current]?.text ?? "");
    writeMeta(metaOf(curRef.current, entriesRef.current[curRef.current]));
    toast(`일기 ${n}편을 가져왔습니다`);
  }

  /* ---------- 화면 계산 ---------- */
  const today = todayKey();
  const isToday = cur === today;
  const entry = entries[cur];
  const fmt = FORMATS.find((f) => f.id === meta.format) ?? FORMATS[0];
  const langs = [["en", "영어"], ["ja", "일본어"]] as const;
  const savedTr = langs.filter(([l]) => entry?.tr[l]);
  const stale = (l: "en" | "ja") => !!entry?.tr[l] && entry.tr[l].src !== entry.text;

  const due = useMemo(() => {
    const now = new Date();
    return ready && settings.remind_on && settings.remind_days.includes(now.getDay()) &&
      `${pad(now.getHours())}:${pad(now.getMinutes())}` >= settings.remind_time && !filled(entries[today]) && dismissed !== today && !(tab === "write" && isToday);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, settings, entries, dismissed, tick, tab, isToday]);

  const hits = useMemo(() => {
    const s = q.trim();
    if (!s) return [];
    const lq = s.toLowerCase();
    const out: { e: Entry; snip: string }[] = [];
    for (const e of Object.values(entries)) {
      const pool = [e.text];
      if (e.meta?.format === "letter" && e.meta.to) pool.push(`To. ${e.meta.to}`);
      if (e.meta?.format === "qa" && e.meta.q) pool.push(`Q. ${e.meta.q}`);
      if (qTr) for (const l of ["en", "ja"]) if (e.tr[l]) pool.push(e.tr[l].text.replace(/[（(][ぁ-ゖー]+[）)]/g, ""));
      for (const t of pool) {
        const i = t.toLowerCase().indexOf(lq);
        if (i < 0) continue;
        const a = Math.max(0, i - 30);
        const b = i + s.length + 60;
        out.push({ e, snip: (a ? "…" : "") + t.slice(a, b).replace(/\s+/g, " ") + (b < t.length ? "…" : "") });
        break;
      }
    }
    return out.sort((x, y) => (x.e.date < y.e.date ? 1 : -1));
  }, [q, qTr, entries]);

  const first = new Date(cal.y, cal.m, 1).getDay();
  const dim = new Date(cal.y, cal.m + 1, 0).getDate();
  const monthKeys = Array.from({ length: dim }, (_, i) => `${cal.y}-${pad(cal.m + 1)}-${pad(i + 1)}`);
  const monthCount = monthKeys.filter((k) => filled(entries[k])).length;
  const nowD = new Date();
  const atThisMonth = cal.y > nowD.getFullYear() || (cal.y === nowD.getFullYear() && cal.m >= nowD.getMonth());
  const navOn = (t: Tab) => (tab === "write" && !isToday ? t === (fromCal ? "cal" : "search") : t === tab);
  const shortDate = (k: string) => { const d = fromKey(k); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

  return (
    <>
      {locked && (
        <div className="lock">
          <h2>잠긴 일기장</h2>
          <p className="muted">비밀번호를 입력하면 열립니다.</p>
          <input ref={lockInput} className="field" type="password" inputMode="numeric" maxLength={6} autoComplete="off" aria-label="비밀번호" autoFocus onKeyDown={(e) => e.key === "Enter" && unlock()} />
          <button className="btn primary" onClick={unlock}>열기</button>
          <p className="muted" role="alert">{lockMsg}</p>
        </div>
      )}

      <main className="app">
        {due && (
          <div className="banner">
            <span><strong>일기 쓸 시간이에요.</strong> 오늘 일기가 아직 비어 있습니다.</span>
            <span className="row">
              <button className="btn primary" onClick={() => go("write")}>지금 쓰기</button>
              <button className="btn" onClick={() => setDismissed(today)}>오늘은 닫기</button>
            </span>
          </div>
        )}

        {tab === "write" && (
          <section className="view">
            <header className="masthead">
              <span className="eyebrow">{isToday ? "오늘" : "지난 일기"}</span>
              <h1>{longDate(cur)}</h1>
              {!isToday && <button className="link" onClick={() => go(fromCal ? "cal" : "search")}>← {fromCal ? "캘린더" : "검색"}로 돌아가기</button>}
            </header>
            <div className="fmt" role="radiogroup" aria-label="일기 형식">
              {FORMATS.map((f) => (
                <button key={f.id} role="radio" aria-checked={meta.format === f.id} disabled={!ready} onClick={() => changeMeta({ format: f.id })}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">{f.icon}</svg>{f.name}
                </button>
              ))}
            </div>
            {meta.format === "qa" && (
              <div className="qa-q">
                <span className="eyebrow">{isToday ? "오늘의 질문" : "이날의 질문"}</span>
                <q>{meta.q}</q>
                <button className="link" onClick={otherQuestion} disabled={!ready}>다른 질문</button>
              </div>
            )}
            <div className={`sheet${meta.format === "letter" ? " letter" : meta.format === "qa" ? " qa" : ""}`}>
              {stamp > 0 && filled(entry) && (
                <div className="done-stamp" key={stamp} aria-hidden="true">{isToday ? "오늘 완료" : "저장 완료"}</div>
              )}
              {meta.format === "letter" && (
                <svg className="postage" viewBox="0 0 44 52" aria-hidden="true">
                  <rect x="2" y="2" width="40" height="48" rx="3" className="perf" />
                  <rect x="7" y="7" width="30" height="38" rx="2" />
                  <path d="M22 34c-6-4.2-9-7.4-9-10.8a4.6 4.6 0 019-1.4 4.6 4.6 0 019 1.4c0 3.4-3 6.6-9 10.8z" className="heart" />
                </svg>
              )}
              {meta.format === "letter" && (
                <label className="letter-to">
                  <span>To.</span>
                  <input value={meta.to} onChange={(e) => changeMeta({ to: e.target.value })} placeholder="받는 사람" maxLength={40} disabled={!ready} aria-label="받는 사람" />
                  <span>에게</span>
                </label>
              )}
              <textarea value={text} onChange={(e) => onType(e.target.value)} placeholder={fmt.hint} disabled={!ready} aria-label={meta.format === "qa" ? "질문에 대한 답" : "일기"} />
              {meta.format === "letter" && (
                <div className="letter-from">
                  {shortDate(cur)} · From. 나
                  <svg className="seal" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16.5c-3.6-2.5-5.4-4.4-5.4-6.4a2.7 2.7 0 015.4-.8 2.7 2.7 0 015.4.8c0 2-1.8 3.9-5.4 6.4z" /></svg>
                </div>
              )}
              <div className="sheet-foot">
                <span className="status">{[status, ready ? `${text.length}자` : ""].filter(Boolean).join(" · ")}</span>
                <span className="row">
                  {filled(entry) && <button className="btn danger" onClick={removeEntry}>{armDel ? "한 번 더 누르면 삭제" : "삭제"}</button>}
                  <button className="btn primary" onClick={async () => { if (await saveNow()) { setStamp(Date.now()); if (!filled(entriesRef.current[curRef.current])) toast("저장했습니다"); } }}>저장</button>
                </span>
              </div>
            </div>
            <div className="row">
              {speechOk && (
                <button className={`btn${listening ? " live" : ""}`} onClick={toggleDictation} disabled={!ready || recording}>
                  <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" /></svg>
                  {listening ? "받아쓰는 중 · 누르면 멈춤" : "말로 쓰기"}
                </button>
              )}
              {recordEnabled && (
                <button className={`btn${recording ? " live" : ""}`} onClick={toggleRecord} disabled={!ready || listening}>
                  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3" /></svg>
                  {recording ? "녹음 중 · 누르면 변환" : "녹음해서 옮기기"}
                </button>
              )}
              {!speechOk && !recordEnabled && <span className="muted">이 브라우저는 받아쓰기를 지원하지 않습니다. 키보드의 마이크 키를 써 주세요.</span>}
            </div>
            <section className="gallery" aria-label="사진">
              {(entry?.photos.length ?? 0) > 0 && (
                <div className="row spread">
                  <h2>사진 {entry!.photos.length}장</h2>
                  {entry!.photos.length > 1 && (
                    <button className="btn" onClick={() => savePhotos(entry!.photos.map((p, i) => ({ p, i })))}>
                      <svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>모두 저장
                    </button>
                  )}
                </div>
              )}
              <div className={`gallery-grid${(entry?.photos.length ?? 0) === 1 ? " one" : ""}`}>
                {(entry?.photos ?? []).map((p, i) => (
                  <button className="g-item" key={p} onClick={() => setView(i)} aria-label={`사진 ${i + 1} 크게 보기`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photos/${p}`} alt={`${longDate(cur)} 사진 ${i + 1}`} loading="lazy" />
                  </button>
                ))}
                <button className="addphoto g-add" onClick={() => ready && photoInput.current?.click()}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                  사진 추가
                </button>
              </div>
              <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; addPhotos(f); }} />
            </section>
            <div className="trans">
              <div className="row spread">
                <h2>번역</h2>
                <span className="row">
                  {langs.map(([l, name]) => (
                    <button key={l} className="btn" onClick={() => translate(l)} disabled={!!trBusy}>
                      {stale(l) ? `${name} 다시 번역` : `${name}로`}
                    </button>
                  ))}
                </span>
              </div>
              {savedTr.map(([l, name]) => (
                <div key={l} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <span className="eyebrow">{name}{stale(l) ? " · 일기를 고친 뒤라 내용이 다를 수 있습니다" : ""}</span>
                  <div className="trans-out" lang={l}>{l === "ja" ? <Ruby text={entry!.tr[l].text} /> : entry!.tr[l].text}</div>
                </div>
              ))}
              {trBusy ? (
                <p className="muted">{trBusy === "en" ? "영어" : "일본어"}로 번역하는 중…</p>
              ) : !savedTr.length ? (
                <p className="muted">버튼을 누르면 번역하고, 결과는 일기와 함께 저장되어 다음에도 그대로 보입니다.</p>
              ) : null}
            </div>
          </section>
        )}

        {tab === "cal" && (
          <section className="view">
            <div className="cal-head">
              <button aria-label="이전 달" onClick={() => setCal((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }))}>‹</button>
              <h1>{cal.y}년 {cal.m + 1}월</h1>
              <button aria-label="다음 달" disabled={atThisMonth} onClick={() => setCal((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }))}>›</button>
            </div>
            <div className="grid7">
              {DOW.map((d) => <div className="dow" key={d}>{d}</div>)}
              {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
              {monthKeys.map((k, i) => {
                const has = filled(entries[k]);
                return (
                  <button key={k} disabled={k > today} aria-label={longDate(k) + (has ? ", 일기 있음" : "")} onClick={() => openDate(k, true)}
                    className={`day${has ? " has" : ""}${k === today ? " today" : ""}${(first + i) % 7 === 0 ? " sun" : ""}`}>
                    {i + 1}
                    {has ? <svg className="dicon" viewBox="0 0 24 24" aria-hidden="true">{(FORMATS.find((f) => f.id === entries[k].meta?.format) ?? FORMATS[0]).icon}</svg> : <i />}
                  </button>
                );
              })}
            </div>
            {monthCount ? (
              <p className="muted">이 달에 쓴 일기 {monthCount}편. 아이콘이 있는 날을 누르면 열립니다.</p>
            ) : (
              <div className="empty-art">
                <Doodle kind="book" />
                <p>이번 달 첫 페이지를 기다리는 중이에요</p>
                <p className="muted">날짜를 누르면 바로 쓸 수 있어요.</p>
              </div>
            )}
          </section>
        )}

        {tab === "search" && (
          <section className="view">
            <h1>지난 일기 찾기</h1>
            <input className="field" type="search" placeholder="키워드를 입력하세요" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
            <label className="switch muted"><input type="checkbox" checked={qTr} onChange={(e) => setQTr(e.target.checked)} /> 번역문에서도 찾기</label>
            <div className="list">
              {!q.trim() ? (
                <div className="empty-art">
                  <Doodle kind="search" />
                  <p className="muted">찾고 싶은 낱말을 입력하면 지난 일기에서 찾아 드릴게요.</p>
                </div>
              ) : !hits.length ? (
                <div className="empty-art">
                  <Doodle kind="search" />
                  <p>“{q.trim()}”이(가) 들어간 일기는 아직 없어요</p>
                  <p className="muted">다른 낱말로 찾아보거나, 번역문에서도 찾기를 켜 보세요.</p>
                </div>
              ) : (
                hits.map((h) => (
                  <button className="item" key={h.e.date} onClick={() => openDate(h.e.date, false)}>
                    <span className="item-date">{longDate(h.e.date)}{h.e.meta && h.e.meta.format !== "normal" ? <> <span className="fmt-tag">{h.e.meta.format === "letter" ? "편지" : "질문"}</span></> : null}</span>
                    <span className="item-snip"><Marked text={h.snip} q={q.trim()} /></span>
                  </button>
                ))
              )}
            </div>
          </section>
        )}

        {tab === "stock" && <Stocks toast={toast} />}

        {tab === "set" && (
          <section className="view">
            <h1>설정</h1>
            <div className="group">
              <h2>일기 쓰는 시간 알림</h2>
              <label className="switch"><input type="checkbox" checked={settings.remind_on} onChange={(e) => saveSettings({ remind_on: e.target.checked })} /> 알림 켜기</label>
              <div className="row"><label htmlFor="rTime">시간</label><input id="rTime" type="time" value={settings.remind_time} onChange={(e) => e.target.value && saveSettings({ remind_time: e.target.value })} /></div>
              <div className="row">
                <button className="btn" onClick={() => saveSettings({ remind_days: [0, 1, 2, 3, 4, 5, 6] })}>매일</button>
                <button className="btn" onClick={() => saveSettings({ remind_days: [1, 2, 3, 4, 5] })}>평일만</button>
              </div>
              <div className="chips">
                {DOW.map((d, i) => (
                  <button key={d} className="chip" aria-pressed={settings.remind_days.includes(i)}
                    onClick={() => saveSettings({ remind_days: settings.remind_days.includes(i) ? settings.remind_days.filter((x) => x !== i) : [...settings.remind_days, i].sort() })}>{d}</button>
                ))}
              </div>
              <p className="muted">앱이 열려 있을 때, 설정한 시간이 지나도 그날 일기가 비어 있으면 화면 위쪽에 알려 드립니다. 앱을 닫은 상태에서는 알림이 오지 않습니다.</p>
            </div>
            <div className="group">
              <h2>공지·소식 알림</h2>
              <PushToggle />
            </div>
            <div className="group">
              <h2>잠금</h2>
              <p className="muted">{settings.pin_hash ? "잠금이 켜져 있습니다. 열 때마다 비밀번호를 묻습니다." : "잠금이 꺼져 있습니다."}</p>
              <div className="row">
                <input className="field" style={{ width: 160 }} type="password" inputMode="numeric" maxLength={6} placeholder="숫자 4~6자리" autoComplete="off" value={pinNew} onChange={(e) => setPinNew(e.target.value)} />
                <button className="btn primary" onClick={setPin}>{settings.pin_hash ? "비밀번호 바꾸기" : "비밀번호 설정"}</button>
                {settings.pin_hash && <button className="btn danger" onClick={async () => { if (await saveSettings({ pin_hash: null })) toast("잠금을 해제했습니다"); }}>잠금 해제</button>}
              </div>
              <p className="muted">화면을 가리는 잠금입니다. 일기는 로그인한 본인 계정으로만 읽을 수 있습니다.</p>
            </div>
            <div className="group">
              <h2>백업</h2>
              <p className="muted">저장된 일기 {Object.keys(entries).length}편</p>
              <p className="muted">읽거나 인쇄할 파일로 내보내기</p>
              <div className="row">
                <button className="btn" onClick={() => exportAs("docx")}>워드</button>
                <button className="btn" onClick={() => exportAs("xlsx")}>엑셀</button>
                <button className="btn" onClick={() => exportAs("txt")}>텍스트</button>
              </div>
              <p className="muted">복원용 백업 (사진 포함, 이 앱에서만 열 수 있음)</p>
              <div className="row">
                <button className="btn" onClick={exportBackup}>복원용 백업 내보내기</button>
                <button className="btn" onClick={() => backupInput.current?.click()}>복원용 백업 가져오기</button>
              </div>
              <input ref={backupInput} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importBackup(f); }} />
              <p className="muted">가져오기는 같은 날짜의 일기를 파일 내용으로 바꿉니다.</p>
            </div>
            <Account admin={admin} toast={toast} logout={async () => { await saveNow(); await logout(); }} />
          </section>
        )}
      </main>

      <nav className="tabbar" aria-label="메뉴">
        <div>
          <button aria-current={navOn("write") ? "page" : undefined} onClick={() => go("write")}>
            <svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>오늘
          </button>
          <button aria-current={navOn("cal") ? "page" : undefined} onClick={() => go("cal")}>
            <svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>캘린더
          </button>
          <button aria-current={navOn("search") ? "page" : undefined} onClick={() => go("search")}>
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>검색
          </button>
          <button aria-current={navOn("stock") ? "page" : undefined} onClick={() => go("stock")}>
            <svg viewBox="0 0 24 24"><path d="M4 19.5h16M5.5 15.5l4.5-4.5 3.5 3.5 5-6" /><path d="M15 8.5h3.5V12" /></svg>주식
          </button>
          <button aria-current={navOn("set") ? "page" : undefined} onClick={() => go("set")}>
            <svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>설정
          </button>
        </div>
      </nav>
      {view !== null && entry?.photos[view] && (
        <div className="viewer" role="dialog" aria-modal="true" aria-label="사진 보기" onClick={() => setView(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/photos/${entry.photos[view]}`} alt={`${longDate(cur)} 사진 ${view + 1}`} onClick={(e) => e.stopPropagation()} />
          <div className="viewer-bar" onClick={(e) => e.stopPropagation()}>
            <div className="row">
              <button className="btn" aria-label="이전 사진" disabled={view === 0} onClick={() => setView(view - 1)}>‹</button>
              <span className="status">{view + 1} / {entry.photos.length}</span>
              <button className="btn" aria-label="다음 사진" disabled={view >= entry.photos.length - 1} onClick={() => setView(view + 1)}>›</button>
            </div>
            <div className="row">
              <button className="btn primary" onClick={() => savePhotos([{ p: entry.photos[view], i: view }])}>
                <svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>저장
              </button>
              <button className="btn danger" onClick={() => {
                if (!armPhotoDel) { setArmPhotoDel(true); return; }
                const p = entry.photos[view];
                setView(entry.photos.length > 1 ? Math.max(0, view - 1) : null);
                removePhoto(p);
              }}>{armPhotoDel ? "한 번 더 누르면 삭제" : "삭제"}</button>
              <button className="btn" onClick={() => setView(null)}>닫기</button>
            </div>
          </div>
        </div>
      )}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
