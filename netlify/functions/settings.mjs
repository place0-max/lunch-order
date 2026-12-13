// 급식 순서 설정을 Netlify Blobs에 저장하고 읽어 오는 함수 (주소: /api/settings)
import { getStore } from "@netlify/blobs";

const KEY = "settings";
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const str = (v, max = 2000) => String(v ?? "").slice(0, max);
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "";
const time = v => /^\d{1,2}:\d{2}$/.test(String(v || "")) ? String(v) : "";

// 들어온 값을 정해진 모양으로만 남기기
function clean(d) {
  d = d && typeof d === "object" ? d : {};
  const list = (a, n = 300) => Array.isArray(a) ? a.slice(0, n) : [];
  return {
    grades: list(d.grades, 10).map(Number).filter(n => n > 0 && n < 20),
    classes: Math.min(30, Math.max(1, Number(d.classes) || 7)),
    startTime: time(d.startTime) || "12:38",
    direction: Number(d.direction) === -1 ? -1 : 1,
    notes: str(d.notes),
    fix: d.fix && date(d.fix.date) && Number(d.fix.start) > 0 ? { date: date(d.fix.date), start: Number(d.fix.start) } : null,
    periods: list(d.periods).filter(p => p && date(p.from)).map(p => ({ from: date(p.from), to: date(p.to) || date(p.from), name: str(p.name, 100), kind: p.kind === "hold" ? "hold" : "off" })),
    specials: list(d.specials).filter(s => s && date(s.from)).map(s => ({ from: date(s.from), to: date(s.to) || date(s.from), name: str(s.name, 100), time: time(s.time), groups: str(s.groups), notes: str(s.notes), replace: s.replace !== false })),
    notices: list(d.notices).filter(n => n && n.text).map(n => ({ from: date(n.from), to: date(n.to) || date(n.from), text: str(n.text, 500) })),
    savedAt: new Date().toISOString()
  };
}

export default async (req) => {
  try { return await handle(req); }
  catch (e) { console.error(e); return json({ error: "store_error" }, 500); }
};

async function handle(req) {
  const store = getStore({ name: "lunch-order", consistency: "strong" });

  if (req.method === "GET") {
    const data = await store.get(KEY, { type: "json" });
    return json(data ?? null);
  }

  if (req.method === "POST") {
    const pw = (globalThis.Netlify?.env?.get?.("ADMIN_PASSWORD")) ?? process.env.ADMIN_PASSWORD;
    if (!pw) return json({ error: "no_password" }, 500);
    let body; try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
    if (!body || body.password !== pw) {
      await new Promise(r => setTimeout(r, 800)); // 비밀번호 마구 넣어 보기 늦추기
      return json({ error: "bad_password" }, 401);
    }
    if (body.action === "check") return json({ ok: true });
    if (body.action === "save") {
      const data = clean(body.data);
      await store.setJSON(KEY, data);
      return json({ ok: true, savedAt: data.savedAt });
    }
    return json({ error: "bad_request" }, 400);
  }

  return json({ error: "method_not_allowed" }, 405);
}

export const config = { path: "/api/settings" };
