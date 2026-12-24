"use client";

import { useEffect, useState } from "react";
import DiaryApp from "@/components/DiaryApp";

// 로그인 없이 둘러보는 화면. 서버 대신 이 브라우저에 저장하고, 예시 일기를 미리 넣어 둔다.
type Entry = { date: string; text: string; photos: string[]; tr: Record<string, { src: string; text: string }> };
type Store = { entries: Record<string, Entry>; settings: Record<string, unknown> | null };

const KEY = "haru-preview-v1";
const CACHE = "haru-preview";
const pad = (n: number) => String(n).padStart(2, "0");
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function seed(): Store {
  const rain = "퇴근길에 비가 와서 편의점에서 우산을 샀다. 집에 와서 따뜻한 차를 마시니 하루의 피로가 풀렸다.";
  const list: Entry[] = [
    {
      date: daysAgo(1),
      text: rain,
      photos: [],
      tr: {
        en: { src: rain, text: "It rained on my way home from work, so I bought an umbrella at a convenience store. Once I got home and had a cup of warm tea, the day's fatigue melted away." },
        ja: { src: rain, text: "仕事（しごと）の帰（かえ）り道（みち）に雨（あめ）が降（ふ）ってきたので、コンビニで傘（かさ）を買（か）った。家（いえ）に帰（かえ）って温（あたた）かいお茶（ちゃ）を飲（の）んだら、一日（いちにち）の疲（つか）れが取（と）れた。" },
      },
    },
    { date: daysAgo(2), text: "점심에 동료와 새로 생긴 국숫집에 갔다. 멸치 육수가 진해서 한 그릇을 다 비웠다. 다음에는 비빔국수를 먹어 봐야지.", photos: [], tr: {} },
    { date: daysAgo(4), text: "아침에 30분 일찍 일어나 동네를 한 바퀴 걸었다. 공기가 차가워서 정신이 맑아졌다. 이번 주에는 세 번은 걷기로 했다.", photos: [], tr: {} },
    { date: daysAgo(7), text: "오랜만에 엄마와 길게 통화했다. 김장 날짜를 정했고, 그날은 일찍 내려가기로 약속했다.", photos: [], tr: {} },
    { date: daysAgo(12), text: "미뤄 둔 책상 정리를 끝냈다. 서랍에서 작년 여행 사진이 나와서 한참 들여다봤다.", photos: [], tr: {} },
  ];
  return { entries: Object.fromEntries(list.map((e) => [e.date, e])), settings: null };
}

function load(): Store {
  try {
    const v = localStorage.getItem(KEY);
    if (v) return JSON.parse(v) as Store;
  } catch {}
  return seed();
}
function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });

async function handle(path: string, method: string, body: BodyInit | null | undefined): Promise<Response> {
  const s = load();
  if (path === "/api/data") return json({ entries: Object.values(s.entries).sort((a, b) => (a.date < b.date ? -1 : 1)), settings: s.settings });
  if (path === "/api/entries") {
    const e = JSON.parse(String(body)) as Entry;
    if (!e.text.trim() && !e.photos.length) delete s.entries[e.date];
    else s.entries[e.date] = e;
    save(s);
    return json({ ok: true });
  }
  if (path === "/api/settings") {
    s.settings = JSON.parse(String(body));
    save(s);
    return json({ ok: true });
  }
  if (path === "/api/photos" && method === "POST") {
    try {
      const blob = body as Blob;
      const id = "demo-" + Math.random().toString(36).slice(2, 10);
      const c = await caches.open(CACHE);
      await c.put("/api/photos/" + id, new Response(blob, { headers: { "Content-Type": blob.type || "image/jpeg" } }));
      return json({ id });
    } catch {
      return json({ error: "미리보기에서는 이 브라우저에 사진을 둘 수 없습니다." }, 500);
    }
  }
  if (path.startsWith("/api/photos/")) {
    try {
      const hit = await (await caches.open(CACHE)).match(path);
      if (hit) return hit;
    } catch {}
    return new Response(null, { status: 404 });
  }
  if (path === "/api/translate") return json({ error: "미리보기에서는 새로 번역할 수 없습니다. 어제 일기에서 번역 예시를 볼 수 있습니다." }, 503);
  return json({ error: "미리보기에서는 쓸 수 없는 기능입니다." }, 503);
}

export default function Preview() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const real = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const path = new URL(raw, location.origin).pathname;
      if (!path.startsWith("/api/")) return real(input, init);
      return handle(path, (init?.method ?? "GET").toUpperCase(), init?.body);
    };
    setOn(true);
    return () => {
      window.fetch = real;
    };
  }, []);

  return (
    <>
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "14px 20px 0" }}>
        <p style={{ background: "var(--accent-soft)", borderRadius: 14, padding: "10px 14px", fontSize: 13 }}>
          미리보기 화면입니다. 예시 일기가 들어 있고, 여기서 쓴 내용은 이 브라우저에만 임시로 남습니다.{" "}
          <a className="link" href="/login">카카오로 시작하기</a>
        </p>
      </div>
      {on && <DiaryApp recordEnabled={false} logout={async () => { location.href = "/login"; }} />}
    </>
  );
}
