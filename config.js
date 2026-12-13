// ───────────────────────────────────────────────
//  급식 순서 안내 · 설정 파일
//  보통은 SHEET_CSV_URL 한 줄만 바꾸면 됩니다.
// ───────────────────────────────────────────────
window.LUNCH_CONFIG = {
  // 구글 시트 [파일 → 공유 → 웹에 게시 → CSV] 로 받은 주소를 따옴표 안에 붙여 넣으세요.
  // 비워 두면 아래 "기본값"만으로 동작합니다.
  SHEET_CSV_URL: "https://docs.google.com/spreadsheets/d/e/2PACX-1vRUw0TKudkfnhHSsYAg-4wBFaN-ZZN7nAA06T-23k0zQ8Ff-AuzXIftCJRUpn_gFNL7INy9SxebFzd6/pub?output=csv",

  // 학년 순서 (먼저 가는 학년부터)
  grades: [3, 2, 1],
  // 학년별 반 수
  classes: 7,
  // 첫 반 이동 시각
  startTime: "12:38",
  // 매주 시작 반이 바뀌는 방향: 1 = 한 칸씩 뒤로(1반→2반→3반), -1 = 앞으로
  direction: 1,

  // 순번표 위 안내 문구
  notes: "1. 급식실에 입장 후 배식줄 2열: 남, 녀로 나누어 배식\n2. 반별 이동 시간",

  // ── 시트를 못 불러올 때 쓰는 기본값 ──
  // 올해만 맞추기: 이 주(월요일)는 각 학년 몇 반부터인지
  fallbackFix: { date: "2026-11-30", start: 6 },
  // 방학·쉬는 기간 (kind: "off" = 급식 없음, "hold" = 급식은 하지만 순서 유지)
  fallbackPeriods: [
    { from: "2027-01-06", to: "2027-02-28", name: "겨울방학", kind: "off" }
  ],
  // 행사일 기본값 (보통은 시트에서 관리)
  fallbackSpecials: []
};
