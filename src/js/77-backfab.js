/* ===== 떠 있는 뒤로 버튼 (대표 2027-01-01 ‘뒤로 가기 버튼을 맨날 찾는다’) =====
   홈 말고 모든 화면·팝업에서 오른쪽 아래 같은 자리(설정에서 왼쪽으로 바꿀 수 있음, 이 기기에만). 누르면: 팝업 닫기 → 그 화면의 [‹ 뒤로](단계가 있는 화면) → 바로 전에 보던 화면 → 없으면 홈 */
let bfHist = [],
  bfLast = "home";
function bfNote() {
  if (tab === bfLast) return;
  if (tab === "home") bfHist = [];
  else if (bfHist[bfHist.length - 1] === tab) bfHist.pop();
  else if (!["home", "input"].includes(bfLast)) bfHist = bfHist.concat(bfLast).slice(-20);
  bfLast = tab;
}
const bfSide = () => {
  try {
    return localStorage.getItem("farm-back") === "left" ? "left" : "right";
  } catch (e) {
    return "right";
  }
};
// 설정 › 화면 배치 아래
const bfSet = () =>
  `<div class="f"><span class="lb">${t("뒤로 버튼 자리")}</span><div class="chipwrap">${[
    ["right", "오른쪽"],
    ["left", "왼쪽"]
  ]
    .map(
      ([k, n]) =>
        `<button type="button" class="chip wrap ${bfSide() === k ? "on" : ""}" data-a="bfSide" data-v="${k}">${t(n)}</button>`
    )
    .join("")}</div></div>`;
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
  // 꽉 찬 [저장] 버튼을 덮지 않게 그 위로
  document.querySelectorAll(sh ? "#sheetRoot .save" : "#view .save").forEach(e => {
    const r = e.getBoundingClientRect();
    if (r.height && r.top < top && r.bottom > top - 64) top = Math.min(top, r.top);
  });
  const L = bfSide() === "left";
  b.style.left = L ? (side && !sh ? nav.right / PC_Z : 0) + 14 + "px" : "auto";
  b.style.right = L ? "auto" : "14px";
  document.body.classList.toggle("bf-right", !L); // 시험용 ‘라벨’ 버튼은 반대쪽으로
  b.style.bottom = (innerHeight - top) / PC_Z + 12 + "px";
}
Object.assign(A, {
  bfSide: v => {
    try {
      localStorage.setItem("farm-back", v);
    } catch (e) {}
    render();
  },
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
