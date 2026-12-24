import path from "node:path";

// 일본어 문장의 한자 뒤에 히라가나 독음을 붙인다. 예: 今日(きょう)は友達(ともだち)に会(あ)った
// 사전은 서버에 함께 올라간 kuromoji 사전을 쓰므로 외부 서비스가 필요 없다.
type Kuro = { convert(text: string, opts: { mode: string; to: string }): Promise<string> };
let ready: Promise<Kuro> | null = null;

function load() {
  if (!ready) {
    ready = (async () => {
      const K = (await import("kuroshiro")).default as unknown as { default?: unknown };
      const A = (await import("kuroshiro-analyzer-kuromoji")).default as unknown as { default?: unknown };
      const Kuroshiro = (K.default ?? K) as new () => Kuro & { init(a: unknown): Promise<void> };
      const Analyzer = (A.default ?? A) as new (o: { dictPath: string }) => unknown;
      const k = new Kuroshiro();
      await k.init(new Analyzer({ dictPath: path.join(process.cwd(), "node_modules/kuromoji/dict") }));
      return k;
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export async function addFurigana(text: string) {
  const k = await load();
  return k.convert(text, { mode: "okurigana", to: "hiragana" });
}
