/* 급식 순서 관리 화면 */
(function () {
"use strict";
const L = window.Lunch;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let D = null, pw = "", dirty = false;

async function api(body) {
  const res = await fetch(L.API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let j = null; try { j = await res.json(); } catch (e) {}
  if (!res.ok) { const err = new Error((j && j.error) || "HTTP " + res.status); err.status = res.status; throw err; }
  return j;
}
const errText = e => e.message === "bad_password" ? "비밀번호가 맞지 않아요."
  : e.message === "no_password" ? "Netlify에 관리자 비밀번호(ADMIN_PASSWORD)가 아직 정해지지 않았어요. 안내서의 설정 단계를 먼저 해 주세요."
  : e.status === 404 ? "저장 기능을 찾지 못했어요. Netlify에 올린 사이트에서 열어 주세요."
  : "서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.";

/* ── 잠금 풀기 ── */
$("lockForm").onsubmit = async e => {
  e.preventDefault();
  const p = $("pw").value; if (!p) return;
  $("lockMsg").textContent = "확인하는 중…";
  try { await api({ action: "check", password: p }); pw = p; try { sessionStorage.setItem("lunchPw", p); } catch (_) {} await open(); }
  catch (err) { $("lockMsg").textContent = errText(err); }
};
async function open() {
  await L.load();
  const S = L.S;
  D = JSON.parse(JSON.stringify(S));
  $("lock").hidden = true; $("editor").hidden = false; $("bar").hidden = false;
  $("fClasses").value = D.classes; $("fGrades").value = D.grades.join(", "); $("fTime").value = to24(D.startTime);
  $("fDir").value = String(D.direction); $("fNotes").value = D.notes;
  $("fFixD").value = D.fix ? D.fix.date : ""; $("fFixS").value = D.fix ? D.fix.start : "";
  renderAll();
}
const to24 = t => { const [h, m] = String(t || "").split(":"); return h ? String(h).padStart(2, "0") + ":" + m : ""; };

/* ── 목록 그리기 ── */
function renderAll() { renderPeriods(); renderSpecials(); renderNotices(); peek(); }
function renderPeriods() {
  $("periods").innerHTML = D.periods.length ? D.periods.map((p, i) => `<div class="item" data-list="periods" data-i="${i}">
    <label>시작일<input type="date" data-k="from" value="${esc(p.from)}"></label>
    <label>끝나는 날<input type="date" data-k="to" value="${esc(p.to)}"></label>
    <label>이름<input data-k="name" value="${esc(p.name)}" placeholder="예: 겨울방학"></label>
    <label>종류<select data-k="kind"><option value="off"${p.kind !== "hold" ? " selected" : ""}>급식 없음</option><option value="hold"${p.kind === "hold" ? " selected" : ""}>순서 유지</option></select></label>
    <button class="del" data-del>삭제</button></div>`).join("") : `<p class="empty">등록된 기간이 없어요.</p>`;
}
function renderSpecials() {
  $("specials").innerHTML = D.specials.length ? D.specials.map((s, i) => `<div class="item sp" data-list="specials" data-i="${i}">
    <label>날짜<input type="date" data-k="from" value="${esc(s.from)}"></label>
    <label>끝나는 날 <small>하루면 비워 두세요</small><input type="date" data-k="to" value="${esc(s.to && s.to !== s.from ? s.to : "")}"></label>
    <label>행사 이름<input data-k="name" value="${esc(s.name)}" placeholder="예: 신봉컵 준결승"></label>
    <label>첫 무리 이동 시각<input type="time" data-k="time" value="${esc(to24(s.time))}"></label>
    <label class="full">순서<textarea data-k="groups" rows="4" placeholder="우선 급식: 3-7, 3-3, 3-6&#10;3학년: 3-1, 3-2, 3-4, 3-5">${esc(s.groups)}</textarea></label>
    <label class="full">이날 안내 문구<textarea data-k="notes" rows="2" placeholder="예: 수요일 분리수거장 13:00~13:10">${esc(s.notes)}</textarea></label>
    <label class="full chk"><input type="checkbox" data-k="replace"${s.replace !== false ? " checked" : ""}> <span>이 주는 기본 순번표 대신 이 순서로 운영 <small>체크하면 그 주엔 행사 순서만 보이고, 기본 순번은 한 주 멈췄다가 다음 주에 이어져요. 하루만 바뀌고 나머지 날은 기본 순서대로라면 체크를 빼세요.</small></span></label>
    <div class="row full"><button data-fill>그날 기본 순서 불러오기</button><button class="del" data-del>삭제</button></div></div>`).join("") : `<p class="empty">등록된 행사일이 없어요.</p>`;
}
function renderNotices() {
  $("notices").innerHTML = D.notices.length ? D.notices.map((n, i) => `<div class="item" data-list="notices" data-i="${i}">
    <label>시작일<input type="date" data-k="from" value="${esc(n.from)}"></label>
    <label>끝나는 날<input type="date" data-k="to" value="${esc(n.to)}"></label>
    <label class="full">공지 내용<input data-k="text" value="${esc(n.text)}" placeholder="예: 기말고사 주간: 시험 끝난 뒤 바로 이동"></label>
    <button class="del" data-del>삭제</button></div>`).join("") : `<p class="empty">등록된 공지가 없어요.</p>`;
}

/* ── 입력 → D ── */
function collect() {
  const fs = $("fFixS").value, fd = $("fFixD").value;
  D.classes = +$("fClasses").value || 7;
  D.grades = $("fGrades").value.split(/[,\s]+/).map(Number).filter(n => n > 0);
  D.startTime = $("fTime").value || "12:38";
  D.direction = +$("fDir").value;
  D.notes = $("fNotes").value;
  D.fix = fd && +fs > 0 ? { date: fd, start: +fs } : null;
  return D;
}
function peek() {
  L.set(collect());
  const w = L.thisWeek(), nx = L.add(w, 7), a = L.weekInfo(w), b = L.weekInfo(nx);
  const t = (m, k) => `${L.kd(m)} 주: ` + (k.kind === "off" ? k.ps.map(L.pName).join(", ") : k.kind === "event" ? k.ev.map(e => e.name).join(", ") + " 순서 (순번 멈춤)" : `각 학년 ${L.startFor(m)}반부터`);
  $("peek").textContent = "미리 보기 · " + t(w, a) + " · " + t(nx, b);
}
function mark() { dirty = true; $("msg").className = "msg"; $("msg").textContent = "저장하지 않은 변경 사항이 있어요."; peek(); }
document.addEventListener("input", e => {
  const it = e.target.closest("[data-list]"), k = e.target.dataset.k;
  if (it && k) {
    const row = D[it.dataset.list][+it.dataset.i];
    row[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    if (it.dataset.list !== "notices" && k === "from" && (!row.to || row.to < row.from) && it.dataset.list === "periods") { row.to = row.from; it.querySelector('[data-k="to"]').value = row.from; }
  }
  if (!$("editor").hidden) mark();
});
document.addEventListener("click", e => {
  const it = e.target.closest("[data-list]");
  if (it && e.target.closest("[data-del]")) {
    const list = it.dataset.list, row = D[list][+it.dataset.i];
    if (!confirmDel(row)) return;
    D[list].splice(+it.dataset.i, 1); renderAll(); mark();
  }
  if (it && e.target.closest("[data-fill]")) {
    const s = D.specials[+it.dataset.i];
    if (!s.from) { say("먼저 날짜를 넣어 주세요."); return; }
    L.set(collect());
    s.groups = L.groupsToText(L.regular(L.mon(L.pd(s.from))));
    if (!s.time) s.time = D.startTime;
    renderSpecials(); mark();
  }
});
function confirmDel(row) { const filled = Object.values(row).some(v => v); return !filled || window.confirm("이 줄을 지울까요?"); }
$("addPeriod").onclick = () => { D.periods.push({ from: "", to: "", name: "", kind: "off" }); renderPeriods(); };
$("addSpecial").onclick = () => { D.specials.push({ from: "", to: "", name: "", time: "", groups: "", notes: "", replace: true }); renderSpecials(); };
$("addNotice").onclick = () => { D.notices.push({ from: "", to: "", text: "" }); renderNotices(); };

/* ── 저장 ── */
function say(t, ok) { $("msg").className = "msg" + (ok ? " ok" : ""); $("msg").textContent = t; }
$("save").onclick = async () => {
  collect();
  const bad = D.periods.find(p => !p.from) || D.specials.find(s => !s.from);
  if (bad) return say("날짜가 비어 있는 줄이 있어요. 날짜를 넣거나 그 줄을 지워 주세요.");
  if (D.periods.some(p => p.to && p.to < p.from) || D.specials.some(s => s.to && s.to < s.from)) return say("끝나는 날이 시작일보다 앞선 줄이 있어요.");
  const data = L.normalize(D);
  data.specials.forEach(s => { if (!s.time) s.time = data.startTime; });
  $("save").disabled = true; say("저장하는 중…");
  try {
    await api({ action: "save", password: pw, data });
    dirty = false; D = JSON.parse(JSON.stringify(data)); renderAll();
    say("저장했어요. 안내 화면에 바로 반영돼요.", true);
  } catch (err) { say(errText(err)); if (err.message === "bad_password") { $("lock").hidden = false; } }
  finally { $("save").disabled = false; }
};
addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

/* 이 탭에서 이미 비밀번호를 넣었으면 바로 열기 */
(async () => {
  let p = ""; try { p = sessionStorage.getItem("lunchPw") || ""; } catch (_) {}
  if (!p) return $("pw").focus();
  try { await api({ action: "check", password: p }); pw = p; await open(); } catch (_) { $("pw").focus(); }
})();
})();
