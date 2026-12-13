/* 급식 순서 안내 — 순서는 날짜로 계산하고, 방학·행사일은 구글 시트에서 읽어 옵니다. */
(function () {
"use strict";
const CFG = Object.assign({
  SHEET_CSV_URL: "", grades: [3, 2, 1], classes: 7, startTime: "12:38", direction: 1,
  notes: "", fallbackFix: null, fallbackPeriods: [], fallbackSpecials: []
}, (typeof window !== "undefined" && window.LUNCH_CONFIG) || {});

// 시트에서 읽은 값이 들어가는 곳 (처음엔 기본값)
let DATA = { fix: CFG.fallbackFix, periods: CFG.fallbackPeriods.slice(), specials: CFG.fallbackSpecials.slice(), notices: [], notes: CFG.notes };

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

// 시트의 날짜 글자를 "YYYY-MM-DD"로 ("2027-01-06", "2027. 1. 6", "2027/1/6", "2027년 1월 6일" 모두 가능)
function normDate(v) {
  const m = String(v || "").match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3]) : "";
}
// 시트의 시각 글자를 "H:MM"으로 ("12:37", "오후 12:37:00", "12시 37분")
function normTime(v) {
  const s = String(v || ""), m = s.match(/(\d{1,2})\D+(\d{2})/);
  if (!m) return "";
  let h = +m[1];
  if (/오후|PM/i.test(s) && h < 12) h += 12;
  if (/오전|AM/i.test(s) && h === 12) h = 0;
  return h + ":" + m[2];
}

/* ───────── 회전 계산 ───────── */
// 학년도: 3월~다음 해 2월
const schoolYear = m => { const f = add(m, 4); return f.getMonth() >= 2 ? f.getFullYear() : f.getFullYear() - 1; };
function marchWeek(y) { let d = new Date(y, 2, 2); while (d.getDay() === 0 || d.getDay() === 6) d = add(d, 1); return mon(d); }
const dayPeriods = d => { const t = ymd(d); return DATA.periods.filter(p => p.from && p.from <= t && (p.to || p.from) >= t); };
function weekInfo(m) {
  const ps = []; let all = true, hold = false;
  for (let i = 0; i < 5; i++) {
    const found = dayPeriods(add(m, i));
    if (!found.length) all = false;
    for (const p of found) { if (!ps.includes(p)) ps.push(p); if (p.kind === "hold") hold = true; }
  }
  return { kind: all ? (hold ? "hold" : "off") : "run", ps };
}
function startFor(m) {
  const y = schoolYear(m); let base = marchWeek(y), s = 1; const f = DATA.fix;
  if (f && f.date && +f.start > 0) { const fm = mon(pd(f.date)); if (schoolYear(fm) === y && +fm <= +m) { base = fm; s = +f.start; } }
  let n = 0;
  for (let w = add(base, 7); +w <= +m; w = add(w, 7)) if (weekInfo(w).kind === "run") n++;
  const C = +CFG.classes || 7;
  return ((((s - 1) + (+CFG.direction || 1) * n) % C) + C) % C + 1;
}
const gradeTitle = () => CFG.grades.slice().sort((a, b) => a - b).join(", ");
function regular(m) {
  const s = startFor(m), C = +CFG.classes || 7;
  const ord = [...Array(C)].map((_, i) => ((s - 1 + i) % C) + 1);
  return CFG.grades.map(g => ({ label: g + "학년", items: ord.map(c => g + "-" + c) }));
}
// "우선 급식: 3-7, 3-3 / 2학년: 2-6, 2-7" 또는 줄바꿈으로 나눈 글
function parseGroups(t) {
  return String(t || "").split(/\n|\s\/\s|\//).map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(":"), lab = i >= 0 ? l.slice(0, i).trim() : "", rest = i >= 0 ? l.slice(i + 1) : l;
    return { label: lab, items: rest.split(/[,、，]/).map(x => x.trim()).filter(Boolean) };
  }).filter(g => g.items.length);
}
// 무리 사이 1분 비우고 시각 붙이기
function timed(groups, start) {
  let k = 0;
  return groups.map((g, gi) => { if (gi) k++; return { label: g.label, items: g.items.map(c => ({ c, t: tm(start, k++) })) }; });
}
const overlaps = (x, a, b) => x.from <= ymd(b) && (x.to || x.from) >= ymd(a);
const weekSpecials = m => DATA.specials.filter(s => overlaps(s, m, add(m, 6))).sort((a, b) => a.from < b.from ? -1 : 1);
const weekNotices = m => DATA.notices.filter(n => !n.from || overlaps(n, m, add(m, 4)));
const rangeText = x => kd(pd(x.from)) + (x.to && x.to !== x.from ? " ~ " + kd(pd(x.to)) : "");
const pName = p => p.name || (p.kind === "hold" ? "순서 유지 기간" : "방학");
const short = it => it.includes("-") ? it.split("-").pop() : it;
// "3학년"처럼 학년 무리면 반 번호만, "우선 급식"처럼 섞인 무리면 "3-7" 그대로
const cellName = (g, it) => /학년$/.test(g.label) ? short(it) : it;
function partNote(w) {
  if (w.kind !== "run" || !w.ps.length) return "";
  return w.ps.map(p => `※ ${rangeText(p)} ${pName(p)}${p.kind === "hold" ? "" : " (급식 없음)"}`).join("\n");
}
function extraNotes(m, w) {
  return [partNote(w), ...weekNotices(m).map(n => "※ " + (n.from ? rangeText(n) + " " : "") + n.text)].filter(Boolean).join("\n");
}

/* ───────── 구글 시트 읽기 ───────── */
function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows;
}
// 시트 → DATA. 머리글: 구분 | 시작일 | 종료일 | 이름 | 시작시각 | 순서 | 안내
function sheetToData(rows) {
  const hi = rows.findIndex(r => r.some(c => c.trim() === "구분"));
  if (hi < 0) throw new Error("머리글 '구분'을 찾지 못했어요");
  const H = rows[hi].map(c => c.trim());
  const col = name => H.findIndex(h => h.replace(/\s/g, "").startsWith(name));
  const ci = { k: col("구분"), a: col("시작일"), b: col("종료일"), n: col("이름"), t: col("시작시각"), o: col("순서"), x: col("안내") };
  const get = (r, k) => ci[k] >= 0 ? String(r[ci[k]] || "").trim() : "";
  const out = { fix: CFG.fallbackFix, periods: [], specials: [], notices: [], notes: CFG.notes };
  let fixSeen = false;
  for (const r of rows.slice(hi + 1)) {
    const kind = get(r, "k").replace(/\s/g, ""); if (!kind) continue;
    const from = normDate(get(r, "a")), to = normDate(get(r, "b")) || from, name = get(r, "n");
    if (/^방학|휴업|급식없음/.test(kind) && from) out.periods.push({ from, to, name: name || "방학", kind: "off" });
    else if (/순서유지|유지/.test(kind) && from) out.periods.push({ from, to, name: name || "순서 유지 기간", kind: "hold" });
    else if (/행사/.test(kind) && from) out.specials.push({ from, to, name: name || "행사일", time: normTime(get(r, "t")) || CFG.startTime, groups: get(r, "o"), notes: get(r, "x") });
    else if (/맞추기|시작반/.test(kind) && from) { const s = parseInt(get(r, "o") || get(r, "n"), 10); if (s > 0 && (!fixSeen || from > out.fix.date)) { out.fix = { date: from, start: s }; fixSeen = true; } }
    else if (/공지|알림/.test(kind) && get(r, "x")) out.notices.push({ from, to, text: get(r, "x") });
    else if (/기본안내|안내문구/.test(kind) && get(r, "x")) out.notes = get(r, "x");
  }
  return out;
}
async function loadSheet() {
  const url = String(CFG.SHEET_CSV_URL || "").trim();
  if (!url) return { ok: false, why: "none" };
  try {
    const res = await fetch(url + (url.includes("?") ? "&" : "?") + "_=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const d = sheetToData(parseCSV(await res.text()));
    try { localStorage.setItem("lunchSheet", JSON.stringify({ at: Date.now(), d })); } catch (e) {}
    return { ok: true, d };
  } catch (e) {
    try { const c = JSON.parse(localStorage.getItem("lunchSheet") || "null"); if (c && c.d) return { ok: false, why: "cache", d: c.d, at: c.at, err: e }; } catch (_) {}
    return { ok: false, why: "fail", err: e };
  }
}

/* ───────── 화면 ───────── */
if (typeof document === "undefined") { // node 테스트용
  module.exports = { setData: d => { DATA = Object.assign({ notices: [], specials: [], periods: [], fix: null, notes: "" }, d); }, startFor, weekInfo, regular, timed, parseCSV, sheetToData, parseGroups, normDate, normTime, mon, pd, ymd };
  return;
}
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const thisWeek = () => { const d = new Date(), w = d.getDay(); return mon(w === 0 || w === 6 ? add(d, 2) : d); };
let cur = thisWeek();

function groupHTML(g) {
  const t0 = g.items[0]?.t, t1 = g.items[g.items.length - 1]?.t;
  return `<div class="grp"><div class="gl">${esc(g.label)}<small>${t0 ? esc(t0) + " ~ " + esc(t1) : ""}</small></div><div class="cells">${g.items.map((x, i) => `<div class="c${i ? "" : " first"}"><b>${esc(cellName(g, x.c))}</b><i>${esc(x.t)}</i></div>`).join("")}</div></div>`;
}
function render() {
  const m = cur, fri = add(m, 4), w = weekInfo(m);
  $("range").textContent = kfull(m) + " ~ " + kd(fri) + (+m === +thisWeek() ? " · 이번 주" : "");
  let h = "";
  if (w.kind === "off") {
    h += `<div class="sheet off"><b>${esc(w.ps.map(pName).join(", "))}</b><span class="foot">${esc(w.ps.map(rangeText).join(", "))} · 급식 순서가 없는 주예요. 다음 급식 주에 이어서 진행돼요.</span></div>`;
  } else {
    const g = timed(regular(m), CFG.startTime), ex = extraNotes(m, w);
    h += `<div class="sheet"><div class="title"><b>[ ${esc(gradeTitle())}학년 ] 급식 순서 안내</b><span>실시일시: ${esc(kfull(m))} ~ ${esc(kfull(fri))}</span></div>`
      + (w.kind === "hold" ? `<p class="pnote">${esc(w.ps.map(pName).join(", "))} 주라 지난주 순서를 그대로 이어가요.</p>` : "")
      + (ex ? `<p class="pnote">${esc(ex)}</p>` : "")
      + `<p class="notes">${esc(DATA.notes)}</p>${g.map(groupHTML).join("")}</div>`;
  }
  weekSpecials(m).forEach((s, i) => {
    const g = timed(parseGroups(s.groups), s.time);
    h += `<div class="sheet sp"><div class="title"><b><span class="badge">행사일</span>${esc(s.name)}</b><span>${esc(rangeText(s))} · 이날은 아래 순서</span></div>`
      + (s.notes ? `<p class="notes">${esc(s.notes)}</p>` : "")
      + (g.length ? g.map(groupHTML).join("") + `<div class="row"><button data-sp="${i}">이날 부착용 인쇄</button></div>` : "") + `</div>`;
  });
  $("sheets").innerHTML = h;
  let a = "";
  for (let i = -1; i < 7; i++) {
    const x = add(thisWeek(), i * 7), k = weekInfo(x);
    a += `<button data-w="${ymd(x)}" class="${+x === +m ? "now" : ""}"><b>${esc(kd(x))} 주</b><br><small>${k.kind === "off" ? esc(k.ps.map(pName).join(", ")) : (k.kind === "hold" ? "순서 유지 · " : "") + "각 학년 " + startFor(x) + "반부터"}${weekSpecials(x).length ? " · 행사일" : ""}</small></button>`;
  }
  $("ahead").innerHTML = a;
  $("txt").textContent = announce(m);
}
function announce(m) {
  const fri = add(m, 4), w = weekInfo(m);
  let t = `[급식 순서 안내] ${kd(m)} ~ ${kd(fri)}\n`;
  if (w.kind === "off") return t + `이번 주는 ${w.ps.map(pName).join(", ")} 기간이라 급식 순서가 없습니다.`;
  if (w.kind === "hold") t += `(${w.ps.map(pName).join(", ")} 주: 지난주 순서 그대로)\n`;
  for (const g of timed(regular(m), CFG.startTime)) t += `${g.label}: ${g.items.map(x => short(x.c)).join(" → ")}반 (${g.items[0].t}~${g.items[g.items.length - 1].t})\n`;
  const ex = extraNotes(m, w); if (ex) t += ex + "\n";
  for (const s of weekSpecials(m)) {
    t += `\n※ ${rangeText(s)} ${s.name}: 이날은 순서가 다릅니다.\n`;
    for (const g of timed(parseGroups(s.groups), s.time)) t += `${g.label ? g.label + ": " : ""}${g.items.map(x => x.c).join(", ")} (${g.items[0].t}~)\n`;
    if (s.notes) t += s.notes + "\n";
  }
  return t.trim();
}
function posterHTML(title, when, notes, groups) {
  const cols = [];
  groups.forEach((g, gi) => { if (gi) cols.push({ gap: 1 }); g.items.forEach((x, i) => cols.push({ t: x.t, c: i ? cellName(g, x.c) : x.c, f: !i, g: gi })); });
  const gRow = groups.map((g, gi) => (gi ? `<td class="gap"></td>` : "") + `<td colspan="${g.items.length}">${esc(g.label)}</td>`).join("");
  return `<h1>${esc(title)}</h1><p class="w">${esc(when)}</p><p class="n">${esc(notes)}</p>`
    + `<table><tr class="g"><td class="h"></td>${gRow}</tr>`
    + `<tr class="t"><td class="h">이동시간</td>${cols.map(c => { if (c.gap) return `<td class="gap"></td>`; const [hh, mm] = String(c.t).split(":"); return `<td>${esc(hh)}<br>:${esc(mm)}</td>`; }).join("")}</tr>`
    + `<tr class="k"><td class="h">반 순서</td>${cols.map(c => c.gap ? `<td class="gap">→</td>` : `<td${c.f ? ' class="f"' : ""}>${esc(c.c)}</td>`).join("")}</tr></table>`;
}
function printPoster(html) { $("poster").innerHTML = html; setTimeout(() => window.print(), 50); }
function say(t) { $("msg").textContent = t; clearTimeout(say.t); say.t = setTimeout(() => $("msg").textContent = "", 6000); }

$("prev").onclick = () => { cur = add(cur, -7); render(); };
$("next").onclick = () => { cur = add(cur, 7); render(); };
$("today").onclick = () => { cur = thisWeek(); render(); };
$("ahead").onclick = e => { const b = e.target.closest("[data-w]"); if (b) { cur = mon(pd(b.dataset.w)); render(); scrollTo({ top: 0, behavior: "smooth" }); } };
$("cp").onclick = async () => {
  const text = announce(cur);
  try { await navigator.clipboard.writeText(text); say("복사했어요. 메신저에 붙여 넣으세요."); }
  catch (e) {
    const r = document.createRange(); r.selectNodeContents($("txt")); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    try { document.execCommand("copy"); say("복사했어요. 메신저에 붙여 넣으세요."); } catch (_) { say("아래 문구를 길게 눌러 복사해 주세요."); }
  }
};
$("pr").onclick = () => {
  const m = cur, w = weekInfo(m);
  if (w.kind === "off") return say("급식 순서가 없는 주예요.");
  const ex = extraNotes(m, w);
  printPoster(posterHTML(`[ ${gradeTitle()}학년 ] 급식 순서 안내`, `실시일시: ${kfull(m)} ~ ${kfull(add(m, 4))}`, DATA.notes + (ex ? "\n" + ex : ""), timed(regular(m), CFG.startTime)));
};
$("sheets").onclick = e => {
  const b = e.target.closest("[data-sp]"); if (!b) return;
  const s = weekSpecials(cur)[+b.dataset.sp]; if (!s) return;
  printPoster(posterHTML(`[ ${gradeTitle()}학년 ] ${s.name} 급식 순서 안내`, `일시: ${pd(s.from).getFullYear()}. ${rangeText(s)} ${s.time} ~`, s.notes || "", timed(parseGroups(s.groups), s.time)));
};

(async () => {
  render(); // 기본값으로 먼저 보여 주기
  const r = await loadSheet();
  const src = $("src");
  if (r.ok) { DATA = r.d; src.textContent = "방학·행사일 정보: 구글 시트에서 방금 불러옴"; }
  else if (r.why === "cache") { DATA = r.d; src.className = "src warn"; src.textContent = "구글 시트를 불러오지 못해 " + new Date(r.at).toLocaleString("ko-KR") + "에 받아 둔 정보로 보여 주고 있어요."; }
  else if (r.why === "fail") { src.className = "src warn"; src.textContent = "구글 시트를 불러오지 못해 기본 설정으로 보여 주고 있어요. 행사일이 빠졌을 수 있어요."; }
  render();
})();
})();
