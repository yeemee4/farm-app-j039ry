/* ================= 신입 직원용 화면 (대표 요청 2026-12-30) =================
   더보기 › 신입 직원용 화면 = 이 휴대폰만 쉬운 화면으로(localStorage, 동기화 안 함) · 앱을 다시 열어도 그대로
   홈·할 일 탭만, 오늘 입력은 ROOKIE_Q 만 · 끄기는 대표·팀장 계정만 (go·openInput·renderTabs·vHome 에서 확인) */
const ROOKIE_KEY = KEY + "-rookie",
  ROOKIE_NAV = ["home", "todo"],
  ROOKIE_TABS = ["home", "todo", "input", "morning", "feedchk"],
  ROOKIE_Q = ["폐사", "이동", "사료", "특이사항", "소독", "분뇨"],
  ROOKIE_NO = "신입 직원용 화면에서는 쓸 수 없어요";
let ROOKIE = (() => {
  try {
    return localStorage.getItem(ROOKIE_KEY) === "1";
  } catch (e) {
    return false;
  }
})();
const rookieNo = () => t(ROOKIE_NO);
function rookieSet(on) {
  ROOKIE = on;
  try {
    on ? localStorage.setItem(ROOKIE_KEY, "1") : localStorage.removeItem(ROOKIE_KEY);
  } catch (e) {}
}
function vRookieHome() {
  const todos = sortTodos(buildTodos().filter(x => x.k !== "am"));
  let h = `<div class="banner info"><b>🔰</b><span>${t("신입 직원용 화면")}</span><button type="button" class="act" data-a="rookieOff">${t("끄기")}</button><button type="button" class="act" data-a="logout">${t("로그아웃")}</button></div>`;
  h += questGauge(buildTodos()) + amHomeCard();
  h += `<div class="sec-t">${t("오늘 입력")}</div><div class="qgrid">${ROOKIE_Q.filter(
    q => QUICK.includes(q) && !(state.labels.hide || {})[q]
  )
    .map(quickBtn)
    .join("")}</div>`;
  h += `<div class="sec-t">${t("오늘 할 일")} <button type="button" data-a="tab" data-v="todo">${t("전체 보기")} ›</button></div>`;
  h += todos.length
    ? todos.slice(0, 6).map(todoBtn).join("")
    : `<div class="empty">${t("오늘 할 일이 없습니다.")}</div>`;
  return h;
}
Object.assign(A, {
  rookieOn: () => {
    if (!confirm(t("신입 직원용 화면을 켤까요? 이 휴대폰은 끄기 전까지 계속 이 화면으로 열립니다."))) return;
    rookieSet(true);
    go("home");
  },
  rookieOff: () => {
    const m = me();
    if (!m || (m.role !== "admin" && m.role !== "leader"))
      return toast(t("신입 직원용 화면은 대표·팀장만 끌 수 있어요. 로그아웃한 뒤 대표·팀장 계정으로 들어와 끄세요"));
    if (!confirm(t("신입 직원용 화면을 끌까요?"))) return;
    rookieSet(false);
    go("home");
  }
});
