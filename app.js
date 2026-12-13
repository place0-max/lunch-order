/* 급식 순서 안내 · 보는 화면 */
(function () {
"use strict";
const L = window.Lunch;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let cur = L.thisWeek();

function groupHTML(g) {
  const t0 = g.items[0]?.t, t1 = g.items[g.items.length - 1]?.t;
  return `<div class="grp"><div class="gl">${esc(g.label)}<small>${t0 ? esc(t0) + " ~ " + esc(t1) : ""}</small></div><div class="cells">${g.items.map((x, i) => `<div class="c${i ? "" : " first"}"><b>${esc(L.cellName(g, x.c))}</b><i>${esc(x.t)}</i></div>`).join("")}</div></div>`;
}
// 오늘이 행사일이면 그 행사 순서만 보여 주기
function todaySpecials(m) {
  const d = new Date(), t = L.ymd(d);
  if (d.getDay() === 0 || d.getDay() === 6 || +L.mon(d) !== +m) return [];
  return L.S.specials.filter(s => s.from <= t && (s.to || s.from) >= t && L.parseGroups(s.groups).length);
}
let showRegular = false;
function specialHTML(s, i, main) {
  const g = L.timed(L.parseGroups(s.groups), L.spTime(s));
  return `<div class="sheet sp"${main ? ' style="margin-top:0"' : ""}><div class="title"><b><span class="badge">${main ? "이번 주 행사" : "행사일"}</span>${esc(s.name)}</b><span>${esc(L.rangeText(s))} · 이날은 아래 순서</span></div>`
    + (s.notes ? `<p class="notes">${esc(s.notes)}</p>` : "")
    + (g.length ? g.map(groupHTML).join("") + `<div class="row"><button data-sp="${i}">이날 부착용 인쇄</button></div>` : "") + `</div>`;
}
function render() {
  const S = L.S, m = cur, fri = L.add(m, 4), w = L.weekInfo(m);
  $("range").textContent = L.kfull(m) + " ~ " + L.kd(fri) + (+m === +L.thisWeek() ? " · 이번 주" : "");
  let h = "";
  const ws = L.weekSpecials(m), now = w.kind === "event" ? w.ev : todaySpecials(m);
  if (now.length) {
    h += now.map(s => specialHTML(s, ws.indexOf(s), true)).join("");
    if (w.kind === "event") h += `<p class="pnote" style="margin-top:12px">이번 주는 ${esc(now.map(x => x.name).join(", "))} 순서로 운영해요. 기본 순번은 한 주 멈췄다가 다음 주에 이어서 진행돼요.</p>`;
    else h += `<div class="row"><button id="toggleReg">${showRegular ? "이번 주 기본 순서 숨기기" : "이번 주 기본 순서도 보기"}</button></div>`;
  }
  if (now.length && (!showRegular || w.kind === "event")) {
    /* 오늘은 행사 순서만 */
  } else if (w.kind === "off") {
    h += `<div class="sheet off"><b>${esc(w.ps.map(L.pName).join(", "))}</b><span class="foot">${esc(w.ps.map(L.rangeText).join(", "))} · 급식 순서가 없는 주예요. 다음 급식 주에 이어서 진행돼요.</span></div>`;
  } else {
    const g = L.timed(L.regular(m), S.startTime), ex = L.extraNotes(m, w);
    h += `<div class="sheet"><div class="title"><b>[ ${esc(L.gradeTitle())}학년 ] 급식 순서 안내</b><span>실시일시: ${esc(L.kfull(m))} ~ ${esc(L.kfull(fri))}</span></div>`
      + (w.kind === "hold" ? `<p class="pnote">${esc(w.ps.map(L.pName).join(", "))} 주라 지난주 순서를 그대로 이어가요.</p>` : "")
      + (ex ? `<p class="pnote">${esc(ex)}</p>` : "")
      + `<p class="notes">${esc(S.notes)}</p>${g.map(groupHTML).join("")}</div>`;
  }
  ws.forEach((s, i) => { if (!now.includes(s)) h += specialHTML(s, i, false); });
  $("sheets").innerHTML = h;
  const tg = $("toggleReg"); if (tg) tg.onclick = () => { showRegular = !showRegular; render(); };
  $("pr").textContent = w.kind === "event" ? "행사 순서 인쇄 (A4 가로)" : now.length && !showRegular ? "오늘 행사 순서 인쇄 (A4 가로)" : "부착용 인쇄 (A4 가로)";
  let a = "";
  for (let i = -1; i < 7; i++) {
    const x = L.add(L.thisWeek(), i * 7), k = L.weekInfo(x);
    a += `<button data-w="${L.ymd(x)}" class="${+x === +m ? "now" : ""}"><b>${esc(L.kd(x))} 주</b><br><small>${k.kind === "off" ? esc(k.ps.map(L.pName).join(", ")) : k.kind === "event" ? esc(k.ev.map(e => e.name).join(", ")) + " (순번 멈춤)" : (k.kind === "hold" ? "순서 유지 · " : "") + "각 학년 " + L.startFor(x) + "반부터"}${L.weekSpecials(x).length ? " · 행사일" : ""}</small></button>`;
  }
  $("ahead").innerHTML = a;
  $("txt").textContent = announce(m);
}
function specialText(s) {
  let t = `[급식 순서 안내] ${L.rangeText(s)} ${s.name}\n`;
  for (const g of L.timed(L.parseGroups(s.groups), L.spTime(s))) t += `${g.label ? g.label + ": " : ""}${g.items.map(x => L.cellName(g, x.c)).join(" → ")}${/학년$/.test(g.label) ? "반" : ""} (${g.items[0].t}~${g.items[g.items.length - 1].t})\n`;
  if (s.notes) t += s.notes + "\n";
  return t.trim();
}
function announce(m) {
  const wk = L.weekInfo(m);
  if (wk.kind === "event") return wk.ev.map(specialText).join("\n\n");
  const now = todaySpecials(m);
  if (now.length && !showRegular) return now.map(specialText).join("\n\n");
  const S = L.S, fri = L.add(m, 4), w = L.weekInfo(m);
  let t = `[급식 순서 안내] ${L.kd(m)} ~ ${L.kd(fri)}\n`;
  if (w.kind === "off") return t + `이번 주는 ${w.ps.map(L.pName).join(", ")} 기간이라 급식 순서가 없습니다.`;
  if (w.kind === "hold") t += `(${w.ps.map(L.pName).join(", ")} 주: 지난주 순서 그대로)\n`;
  for (const g of L.timed(L.regular(m), S.startTime)) t += `${g.label}: ${g.items.map(x => L.short(x.c)).join(" → ")}반 (${g.items[0].t}~${g.items[g.items.length - 1].t})\n`;
  const ex = L.extraNotes(m, w); if (ex) t += ex + "\n";
  for (const s of L.weekSpecials(m)) {
    t += `\n※ ${L.rangeText(s)} ${s.name}: 이날은 순서가 다릅니다.\n`;
    for (const g of L.timed(L.parseGroups(s.groups), L.spTime(s))) t += `${g.label ? g.label + ": " : ""}${g.items.map(x => x.c).join(", ")} (${g.items[0].t}~)\n`;
    if (s.notes) t += s.notes + "\n";
  }
  return t.trim();
}
function posterHTML(title, when, notes, groups) {
  const cols = [];
  groups.forEach((g, gi) => { if (gi) cols.push({ gap: 1 }); g.items.forEach((x, i) => cols.push({ t: x.t, c: i ? L.cellName(g, x.c) : x.c, f: !i })); });
  // 칸 너비에 맞춰 글자 크기 정하기 (A4 가로 표 너비 약 250mm)
  const n = cols.filter(c => !c.gap).length, gaps = cols.length - n;
  const cellMm = (273 * 0.92 - gaps * 6) / Math.max(1, n);
  const fit = t => Math.max(9, Math.min(26, Math.floor((cellMm - 1.5) / (String(t).length * 0.62) * 2.83)));
  const gRow = groups.map((g, gi) => (gi ? `<td class="gap"></td>` : "") + `<td colspan="${g.items.length}">${esc(g.label)}</td>`).join("");
  return `<h1>${esc(title)}</h1><p class="w">${esc(when)}</p><p class="n">${esc(notes)}</p>`
    + `<table><tr class="g"><td class="h"></td>${gRow}</tr>`
    + `<tr class="t"><td class="h">이동시간</td>${cols.map(c => { if (c.gap) return `<td class="gap"></td>`; const [hh, mm] = String(c.t).split(":"); return `<td>${esc(hh)}<br>:${esc(mm)}</td>`; }).join("")}</tr>`
    + `<tr class="k"><td class="h">반 순서</td>${cols.map(c => c.gap ? `<td class="gap">→</td>` : `<td${c.f ? ' class="f"' : ""} style="font-size:${fit(c.c)}pt">${esc(c.c)}</td>`).join("")}</tr></table>`;
}
function printPoster(html) { $("poster").innerHTML = html; setTimeout(() => window.print(), 50); }
function say(t) { $("msg").textContent = t; clearTimeout(say.t); say.t = setTimeout(() => $("msg").textContent = "", 6000); }

$("prev").onclick = () => { cur = L.add(cur, -7); render(); };
$("next").onclick = () => { cur = L.add(cur, 7); render(); };
$("today").onclick = () => { cur = L.thisWeek(); render(); };
$("ahead").onclick = e => { const b = e.target.closest("[data-w]"); if (b) { cur = L.mon(L.pd(b.dataset.w)); render(); scrollTo({ top: 0, behavior: "smooth" }); } };
$("cp").onclick = async () => {
  try { await navigator.clipboard.writeText(announce(cur)); say("복사했어요. 메신저에 붙여 넣으세요."); }
  catch (e) {
    const r = document.createRange(); r.selectNodeContents($("txt")); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    try { document.execCommand("copy"); say("복사했어요. 메신저에 붙여 넣으세요."); } catch (_) { say("아래 문구를 길게 눌러 복사해 주세요."); }
  }
};
function printSpecial(s) {
  printPoster(posterHTML(`[ ${L.gradeTitle()}학년 ] ${s.name} 급식 순서 안내`, `일시: ${L.pd(s.from).getFullYear()}. ${L.rangeText(s)} ${L.spTime(s)} ~`, s.notes || "", L.timed(L.parseGroups(s.groups), L.spTime(s))));
}
$("pr").onclick = () => {
  const m = cur, w = L.weekInfo(m), now = w.kind === "event" ? w.ev : todaySpecials(m);
  if (now.length && (!showRegular || w.kind === "event")) return printSpecial(now[0]);
  if (w.kind === "off") return say("급식 순서가 없는 주예요.");
  const ex = L.extraNotes(m, w);
  printPoster(posterHTML(`[ ${L.gradeTitle()}학년 ] 급식 순서 안내`, `실시일시: ${L.kfull(m)} ~ ${L.kfull(L.add(m, 4))}`, L.S.notes + (ex ? "\n" + ex : ""), L.timed(L.regular(m), L.S.startTime)));
};
$("sheets").onclick = e => {
  const b = e.target.closest("[data-sp]"); if (!b) return;
  const s = L.weekSpecials(cur)[+b.dataset.sp]; if (s) printSpecial(s);
};

(async () => {
  render();
  const r = await L.load();
  if (!r.ok) {
    const src = $("src"); src.className = "src warn";
    src.textContent = r.cache ? "저장된 설정을 불러오지 못해 " + new Date(r.at).toLocaleString("ko-KR") + "에 받아 둔 정보로 보여 주고 있어요."
      : "저장된 설정을 불러오지 못해 기본 설정으로 보여 주고 있어요. 행사일이 빠졌을 수 있어요.";
  }
  render();
})();
})();
