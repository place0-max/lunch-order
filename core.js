/* 급식 순서 안내 · 공통 계산 (화면과 관리자 화면이 함께 씀) */
(function (root) {
"use strict";
const BASE = Object.assign({
  grades: [3, 2, 1], classes: 7, startTime: "12:38", direction: 1, notes: "",
  fix: null, periods: [], specials: [], notices: []
}, (root.LUNCH_CONFIG || {}));

// 지금 쓰는 설정 (기본값 → 관리자가 저장한 값으로 덮어씀)
let S = normalize({});

function normalize(d) {
  d = d || {};
  const pick = (k, f) => d[k] !== undefined && d[k] !== null && d[k] !== "" ? d[k] : f;
  const grades = Array.isArray(d.grades) ? d.grades.map(Number).filter(n => n > 0)
    : typeof d.grades === "string" ? d.grades.split(/[,\s]+/).map(Number).filter(n => n > 0) : BASE.grades;
  return {
    grades: grades.length ? grades : BASE.grades,
    classes: +pick("classes", BASE.classes) || 7,
    startTime: normTime(pick("startTime", BASE.startTime)) || "12:38",
    direction: +pick("direction", BASE.direction) === -1 ? -1 : 1,
    notes: String(pick("notes", BASE.notes)),
    fix: d.fix !== undefined ? (d.fix && d.fix.date && +d.fix.start > 0 ? { date: d.fix.date, start: +d.fix.start } : null) : BASE.fix,
    periods: (d.periods || BASE.periods || []).filter(p => p && p.from).map(p => ({ from: p.from, to: p.to || p.from, name: p.name || "", kind: p.kind === "hold" ? "hold" : "off" })),
    specials: (d.specials || BASE.specials || []).filter(s => s && s.from).map(s => ({ from: s.from, to: s.to || s.from, name: s.name || "행사일", time: normTime(s.time) || "", groups: s.groups || "", notes: s.notes || "", replace: s.replace !== false })),
    notices: (d.notices || BASE.notices || []).filter(n => n && n.text).map(n => ({ from: n.from || "", to: n.to || n.from || "", text: n.text }))
  };
}

/* ───────── 날짜 도우미 ───────── */
const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const pd = s => { const [a, b, c] = String(s).split("-").map(Number); return new Date(a, b - 1, c); };
const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mon = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return add(x, -((x.getDay() + 6) % 7)); };
const DW = "일월화수목금토";
const kd = d => (d.getMonth() + 1) + ". " + pad(d.getDate()) + ".(" + DW[d.getDay()] + ")";
const kfull = d => d.getFullYear() + ". " + kd(d);
const tm = (t, n) => { let [h, m] = t.split(":").map(Number); m += n; h += Math.floor(m / 60); m %= 60; return h + ":" + pad(m); };
function normTime(v) {
  const s = String(v || ""), m = s.match(/(\d{1,2})\D+(\d{2})/);
  if (!m) return "";
  let h = +m[1];
  if (/오후|PM/i.test(s) && h < 12) h += 12;
  return h + ":" + m[2];
}
const thisWeek = () => { const d = new Date(), w = d.getDay(); return mon(w === 0 || w === 6 ? add(d, 2) : d); };

/* ───────── 회전 계산 ───────── */
const schoolYear = m => { const f = add(m, 4); return f.getMonth() >= 2 ? f.getFullYear() : f.getFullYear() - 1; };
function marchWeek(y) { let d = new Date(y, 2, 2); while (d.getDay() === 0 || d.getDay() === 6) d = add(d, 1); return mon(d); }
const dayPeriods = d => { const t = ymd(d); return S.periods.filter(p => p.from <= t && (p.to || p.from) >= t); };
function weekInfo(m) {
  const ps = []; let all = true, hold = false;
  for (let i = 0; i < 5; i++) {
    const found = dayPeriods(add(m, i));
    if (!found.length) all = false;
    for (const p of found) { if (!ps.includes(p)) ps.push(p); if (p.kind === "hold") hold = true; }
  }
  if (all) return { kind: hold ? "hold" : "off", ps };
  // 그 주 대신 운영하는 행사(신봉컵 등)가 있으면 기본 순번을 한 주 멈춤
  const ev = S.specials.filter(x => x.replace && x.groups && overlaps(x, m, add(m, 4)));
  if (ev.length) return { kind: "event", ps, ev };
  return { kind: "run", ps };
}
function startFor(m) {
  const y = schoolYear(m); let base = marchWeek(y), s = 1; const f = S.fix;
  if (f && f.date && +f.start > 0) { const fm = mon(pd(f.date)); if (schoolYear(fm) === y && +fm <= +m) { base = fm; s = +f.start; } }
  let n = 0;
  for (let w = add(base, 7); +w <= +m; w = add(w, 7)) if (weekInfo(w).kind === "run") n++;
  const C = S.classes;
  return ((((s - 1) + S.direction * n) % C) + C) % C + 1;
}
const gradeTitle = () => S.grades.slice().sort((a, b) => a - b).join(", ");
function regular(m) {
  const s = startFor(m), C = S.classes;
  const ord = [...Array(C)].map((_, i) => ((s - 1 + i) % C) + 1);
  return S.grades.map(g => ({ label: g + "학년", items: ord.map(c => g + "-" + c) }));
}
function parseGroups(t) {
  return String(t || "").split(/\n|\//).map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(":"), lab = i >= 0 ? l.slice(0, i).trim() : "", rest = i >= 0 ? l.slice(i + 1) : l;
    return { label: lab, items: rest.split(/[,、，]/).map(x => x.trim()).filter(Boolean) };
  }).filter(g => g.items.length);
}
const groupsToText = gs => gs.map(g => (g.label ? g.label + ": " : "") + g.items.join(", ")).join("\n");
function timed(groups, start) {
  let k = 0;
  return groups.map((g, gi) => { if (gi) k++; return { label: g.label, items: g.items.map(c => ({ c, t: tm(start, k++) })) }; });
}
const overlaps = (x, a, b) => x.from <= ymd(b) && (x.to || x.from) >= ymd(a);
const weekSpecials = m => S.specials.filter(s => overlaps(s, m, add(m, 6))).sort((a, b) => a.from < b.from ? -1 : 1);
const weekNotices = m => S.notices.filter(n => !n.from || overlaps(n, m, add(m, 4)));
const rangeText = x => kd(pd(x.from)) + (x.to && x.to !== x.from ? " ~ " + kd(pd(x.to)) : "");
const pName = p => p.name || (p.kind === "hold" ? "순서 유지 기간" : "방학");
const short = it => it.includes("-") ? it.split("-").pop() : it;
const cellName = (g, it) => /학년$/.test(g.label) ? short(it) : it;
function partNote(w) {
  if (w.kind !== "run" || !w.ps.length) return "";
  return w.ps.map(p => `※ ${rangeText(p)} ${pName(p)}${p.kind === "hold" ? "" : " (급식 없음)"}`).join("\n");
}
function extraNotes(m, w) {
  return [partNote(w), ...weekNotices(m).map(n => "※ " + (n.from ? rangeText(n) + " " : "") + n.text)].filter(Boolean).join("\n");
}
const spTime = s => s.time || S.startTime;

/* ───────── 저장된 설정 불러오기 ───────── */
const API = "/api/settings";
async function load() {
  try {
    const res = await fetch(API, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const d = await res.json();
    if (d && typeof d === "object") { try { localStorage.setItem("lunchSettings", JSON.stringify({ at: Date.now(), d })); } catch (e) {} }
    S = normalize(d || {});
    return { ok: true, empty: !d };
  } catch (e) {
    try { const c = JSON.parse(localStorage.getItem("lunchSettings") || "null"); if (c && c.d) { S = normalize(c.d); return { ok: false, cache: true, at: c.at }; } } catch (_) {}
    S = normalize({});
    return { ok: false };
  }
}

const Lunch = {
  get S() { return S; }, set: d => { S = normalize(d); }, normalize, load, API,
  pad, ymd, pd, add, mon, kd, kfull, tm, normTime, thisWeek,
  weekInfo, startFor, gradeTitle, regular, parseGroups, groupsToText, timed,
  weekSpecials, weekNotices, rangeText, pName, short, cellName, partNote, extraNotes, spTime
};
if (typeof module !== "undefined" && module.exports) module.exports = Lunch; else root.Lunch = Lunch;
})(typeof window !== "undefined" ? window : globalThis);
