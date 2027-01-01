/* ===== 떠 있는 뒤로 버튼 (대표 2027-01-01 ‘뒤로 가기 버튼을 맨날 찾는다’) =====
   홈 말고 모든 화면·팝업에서 왼쪽 아래 같은 자리. 누르면: 팝업 닫기 → 그 화면의 [‹ 뒤로](단계가 있는 화면) → 바로 전에 보던 화면 → 없으면 홈 */
let bfHist = [],
  bfLast = "home";
function bfNote() {
  if (tab === bfLast) return;
  if (tab === "home") bfHist = [];
  else if (bfHist[bfHist.length - 1] === tab) bfHist.pop();
  else if (!["home", "input"].includes(bfLast)) bfHist = bfHist.concat(bfLast).slice(-20);
  bfLast = tab;
}
const bfSheet = () => !!$("#sheetRoot .sheet");
// 자리: 아래 메뉴·저장 줄·숫자판 바로 위(PC 는 왼쪽 메뉴 옆)
function bfPlace() {
  const b = $("#backFab");
  if (!b) return;
  const sh = bfSheet();
  b.hidden = IS_SETUP || (tab === "home" && !sh);
  b.classList.toggle("on-sheet", sh);
  b.innerHTML = `<i aria-hidden="true">‹</i>${t("뒤로")}`;
  if (b.hidden) return;
  const nav = $("nav.tabs").getBoundingClientRect(),
    side = nav.height > innerHeight / 2; // PC 왼쪽 메뉴
  let top = side || sh ? innerHeight : nav.top;
  document.querySelectorAll(sh ? ".sa-pad" : ".dock,.su-end,#skSave,.sa-pad").forEach(e => {
    const r = e.getBoundingClientRect();
    if (r.height && r.top < innerHeight && r.bottom > top - 30) top = Math.min(top, r.top);
  });
  b.style.left = (side && !sh ? nav.right : 0) + 14 + "px";
  b.style.bottom = innerHeight - top + 12 + "px";
}
Object.assign(A, {
  fabBack: () => {
    if (bfSheet()) {
      const c = $('#sheetRoot .sheet [data-a="closeSheet"]');
      return c ? c.click() : closeSheet();
    }
    const k = $("#view .back:not([href]):not([data-a=bcsList])"); // BCS 의 그 버튼은 ‘목록 입력’ 전환이라 뺌
    if (k && k.dataset.a !== "tab") return k.click();
    go(bfHist[bfHist.length - 1] || (k && k.dataset.v) || "home");
  }
});
AFTER_RENDER.push(() => {
  bfNote();
  bfPlace();
});
// 팝업이 열리고 닫힐 때, 내리거나 누를 때(저장 줄·숫자판이 움직임) 자리 다시 잡기
let bfRaf = 0;
const bfSoon = () => {
  cancelAnimationFrame(bfRaf);
  bfRaf = requestAnimationFrame(bfPlace);
};
new MutationObserver(bfSoon).observe($("#sheetRoot"), { childList: true });
addEventListener("scroll", bfSoon, { passive: true });
addEventListener("resize", bfSoon);
["click", "focusin", "focusout"].forEach(k => document.addEventListener(k, () => setTimeout(bfSoon, 30)));
