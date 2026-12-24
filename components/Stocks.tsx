"use client";

import { useEffect, useMemo, useState } from "react";
import "./stocks.css";

type H = { id?: string; name: string; qty: number; buy: number; cur: number; target: number | null; memo: string };
type Draft = { id?: string; name: string; qty: string; buy: string; cur: string; target: string; memo: string };

const EMPTY: Draft = { name: "", qty: "", buy: "", cur: "", target: "", memo: "" };
const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.round(Math.abs(n)).toLocaleString("ko-KR")}원`;
const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}%`;
const tone = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : "flat");
const toNum = (s: string) => Number(s.replace(/,/g, "").trim());
const okNum = (s: string) => s.trim() !== "" && Number.isFinite(toNum(s)) && toNum(s) >= 0;

export default function Stocks({ toast }: { toast: (m: string) => void }) {
  const [list, setList] = useState<H[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "local" | "error">("loading");
  const [form, setForm] = useState<Draft | null>(null);
  const [armDel, setArmDel] = useState<string | null>(null);
  const [curEdit, setCurEdit] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/holdings");
        if (r.status === 401) return setState("local");
        if (!r.ok) throw new Error();
        const j = await r.json();
        setList(j.holdings.map((h: H) => ({ ...h, memo: h.memo ?? "" })));
        setState("ready");
      } catch {
        setState("error");
      }
    })();
  }, []);

  async function save(h: H): Promise<string | null> {
    if (state === "local") return h.id ?? crypto.randomUUID();
    try {
      const r = await fetch("/api/holdings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(h) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      return j.id;
    } catch (e) {
      toast((e as Error).message || "저장하지 못했습니다. 다시 시도해 주세요.");
      return null;
    }
  }

  async function submit() {
    if (!form) return;
    if (!form.name.trim()) return toast("종목명을 입력해 주세요");
    if (!okNum(form.qty) || !okNum(form.buy) || !okNum(form.cur)) return toast("수량·매수단가·현재가를 숫자로 입력해 주세요");
    if (form.target.trim() && !okNum(form.target)) return toast("목표가를 숫자로 입력해 주세요");
    const h: H = {
      id: form.id, name: form.name.trim(), qty: toNum(form.qty), buy: toNum(form.buy), cur: toNum(form.cur),
      target: form.target.trim() ? toNum(form.target) : null, memo: form.memo.trim(),
    };
    const id = await save(h);
    if (!id) return;
    setList((l) => (form.id ? l.map((x) => (x.id === form.id ? { ...h, id } : x)) : [...l, { ...h, id }]));
    setForm(null);
    toast(form.id ? "수정했습니다" : "종목을 추가했습니다");
  }

  async function updateCur(h: H) {
    const raw = curEdit[h.id!];
    if (raw === undefined) return;
    setCurEdit((c) => { const n = { ...c }; delete n[h.id!]; return n; });
    if (!okNum(raw)) return toast("현재가를 숫자로 입력해 주세요");
    const cur = toNum(raw);
    if (cur === h.cur) return;
    const next = { ...h, cur };
    setList((l) => l.map((x) => (x.id === h.id ? next : x)));
    if (!(await save(next))) setList((l) => l.map((x) => (x.id === h.id ? h : x)));
  }

  async function remove(h: H) {
    if (armDel !== h.id) {
      setArmDel(h.id!);
      setTimeout(() => setArmDel((a) => (a === h.id ? null : a)), 3500);
      return;
    }
    setArmDel(null);
    if (state !== "local") {
      const r = await fetch(`/api/holdings?id=${h.id}`, { method: "DELETE" }).catch(() => null);
      if (!r?.ok) return toast("삭제하지 못했습니다");
    }
    setList((l) => l.filter((x) => x.id !== h.id));
    toast("삭제했습니다");
  }

  const sum = useMemo(() => {
    const cost = list.reduce((s, h) => s + h.qty * h.buy, 0);
    const value = list.reduce((s, h) => s + h.qty * h.cur, 0);
    const withT = list.filter((h) => h.target != null);
    const targetValue = list.reduce((s, h) => s + h.qty * (h.target ?? h.cur), 0);
    return { cost, value, pl: value - cost, rate: cost ? ((value - cost) / cost) * 100 : 0, targetPl: targetValue - cost, hasTarget: withT.length > 0, hit: withT.filter((h) => h.cur >= (h.target as number)).length, withT: withT.length };
  }, [list]);

  const field = (k: keyof Draft, label: string, ph: string, numeric = true) => (
    <label className="sf">
      <span>{label}</span>
      <input className="field" value={form![k] ?? ""} placeholder={ph} inputMode={numeric ? "decimal" : "text"} autoComplete="off"
        onChange={(e) => setForm({ ...form!, [k]: e.target.value })} />
    </label>
  );

  return (
    <section className="view">
      <h1>보유 주식</h1>
      {state === "local" && <p className="muted">미리보기에서는 계산만 되고 저장되지 않습니다.</p>}
      {state === "error" && <p className="muted">목록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>}

      <div className="s-sum">
        <div className="s-sum-main">
          <span className="eyebrow">손익 합계</span>
          <strong className={tone(sum.pl)}>{signed(sum.pl)}</strong>
          <span className={`s-rate ${tone(sum.pl)}`}>{pct(sum.rate)}</span>
        </div>
        <dl className="s-sum-grid">
          <div><dt>총 매수금액</dt><dd>{won(sum.cost)}</dd></div>
          <div><dt>총 평가금액</dt><dd>{won(sum.value)}</dd></div>
          {sum.hasTarget && <div><dt>목표가 도달 시 손익</dt><dd className={tone(sum.targetPl)}>{signed(sum.targetPl)}</dd></div>}
          {sum.hasTarget && <div><dt>목표 도달</dt><dd>{sum.hit} / {sum.withT}종목</dd></div>}
        </dl>
      </div>

      {form ? (
        <div className="s-form">
          <h2>{form.id ? "종목 수정" : "종목 추가"}</h2>
          {field("name", "종목명", "예: 삼성전자", false)}
          <div className="s-form-row">
            {field("qty", "수량", "주")}
            {field("buy", "매수단가", "원")}
          </div>
          <div className="s-form-row">
            {field("cur", "현재가", "원")}
            {field("target", "목표가 (선택)", "원")}
          </div>
          {field("memo", "메모 (선택)", "매수 이유, 손절 기준 등", false)}
          <div className="row">
            <button className="btn primary" onClick={submit}>{form.id ? "수정 저장" : "추가"}</button>
            <button className="btn" onClick={() => setForm(null)}>취소</button>
          </div>
        </div>
      ) : (
        <button className="btn primary s-add" onClick={() => setForm({ ...EMPTY })} disabled={state === "loading"}>
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>종목 추가
        </button>
      )}

      {state === "loading" ? (
        <p className="muted">불러오는 중…</p>
      ) : !list.length ? (
        <div className="empty-art">
          <svg className="doodle" viewBox="0 0 120 96" aria-hidden="true">
            <path d="M18 78h86" className="soft" />
            <path d="M24 66l20-18 16 10 26-26" />
            <path d="M76 32h10v10" />
            <path d="M98 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" className="spark" />
          </svg>
          <p>아직 등록한 종목이 없어요</p>
          <p className="muted">보유 종목을 추가하면 손익을 한눈에 볼 수 있어요.</p>
        </div>
      ) : (
        <div className="s-list">
          {list.map((h) => {
            const cost = h.qty * h.buy, value = h.qty * h.cur, pl = value - cost, rate = cost ? (pl / cost) * 100 : 0;
            const t = h.target;
            const hit = t != null && h.cur >= t;
            const left = t != null && h.cur > 0 ? ((t - h.cur) / h.cur) * 100 : 0;
            const prog = t != null && t > h.buy ? Math.max(0, Math.min(1, (h.cur - h.buy) / (t - h.buy))) : hit ? 1 : 0;
            return (
              <article className="s-card" key={h.id}>
                <div className="row spread">
                  <h2>{h.name}</h2>
                  {hit && <span className="s-badge">목표 도달</span>}
                </div>
                <p className="muted">{h.qty.toLocaleString("ko-KR")}주 · 매수단가 {won(h.buy)}</p>
                <div className="s-nums">
                  <label className="s-cur">
                    <span>현재가</span>
                    <input className="field" inputMode="decimal" aria-label={`${h.name} 현재가`}
                      value={curEdit[h.id!] ?? String(h.cur)}
                      onChange={(e) => setCurEdit((c) => ({ ...c, [h.id!]: e.target.value }))}
                      onBlur={() => updateCur(h)}
                      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                  </label>
                  <div>
                    <span>평가금액</span>
                    <b>{won(value)}</b>
                  </div>
                  <div>
                    <span>손익</span>
                    <b className={tone(pl)}>{signed(pl)}</b>
                    <small className={tone(pl)}>{pct(rate)}</small>
                  </div>
                </div>
                {t != null && (
                  <div className="s-target">
                    <div className="row spread">
                      <span>목표가 {won(t)} <small className="muted">(매수가 대비 {pct(h.buy ? ((t - h.buy) / h.buy) * 100 : 0)})</small></span>
                      <span className={hit ? "up" : "muted"}>{hit ? "도달했어요" : `${left.toFixed(1)}% 남음`}</span>
                    </div>
                    <div className="s-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(prog * 100)} aria-label="목표가 진행률">
                      <i style={{ width: `${prog * 100}%` }} className={hit ? "hit" : ""} />
                    </div>
                    <p className="muted">목표가 도달 시 손익 {signed(h.qty * (t - h.buy))}</p>
                  </div>
                )}
                {h.memo && <p className="s-memo">{h.memo}</p>}
                <div className="row">
                  <button className="btn" onClick={() => setForm({ id: h.id, name: h.name, qty: String(h.qty), buy: String(h.buy), cur: String(h.cur), target: h.target == null ? "" : String(h.target), memo: h.memo })}>수정</button>
                  <button className="btn danger" onClick={() => remove(h)}>{armDel === h.id ? "한 번 더 누르면 삭제" : "삭제"}</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="muted">현재가는 직접 입력한 값이며, 수수료·세금은 계산에 포함되지 않습니다.</p>
    </section>
  );
}
