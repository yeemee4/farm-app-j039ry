/* ===== PC 화면 (설정 › 화면 배치 · 상단 [PC]/[휴대폰] 버튼 = 누르면 바뀔 화면, 이 기기에만 저장) =====
   넓은 화면 규칙은 build.py 의 pc_css 가 html[data-pc] 로 켜고 끔 */
const PC_MODES = [
  ["auto", "자동"],
  ["off", "휴대폰"],
  ["on", "PC"]
];
function pcMode() {
  try {
    return localStorage.getItem("farm-pc") || "auto";
  } catch (e) {
    return "auto";
  }
}
function isPC() {
  const m = pcMode();
  return m === "on" || (m === "auto" && innerWidth >= 1024);
}
function pcSet() {
  const m = pcMode();
  return `<div class="f"><span class="lb">${t("화면 배치")} <small class="sow-meta">${t("자동 = 창 너비에 맞춤")}</small></span><div class="chipwrap">${PC_MODES.map(([k, n]) => `<button type="button" class="chip wrap ${m === k ? "on" : ""}" data-a="pcMode" data-v="${k}">${t(n)}</button>`).join("")}</div></div>`;
}
Object.assign(A, {
  pcMode: v => {
    try {
      localStorage.setItem("farm-pc", v);
    } catch (e) {}
    render();
  },
  pcTog: () => A.pcMode(isPC() ? "off" : "on")
});
let pcWas = isPC();
addEventListener("resize", () => {
  if (pcMode() === "auto") applyPc();
  // 창을 넓히거나 좁혀 배치가 바뀌면 다시 그림(적는 중이거나 창이 열려 있으면 다음에)
  if (pcWas === isPC() || $("#sheetRoot").innerHTML || document.activeElement.matches("input,textarea,select")) return;
  pcWas = isPC();
  render();
});
// ---- 마우스로 끌어서 밀기 (대표 2027-01-01 ‘브라우저는 드래그가 안 되니’): 컴퓨터에서 휴대폰 화면으로 볼 때도
//      옆으로 잘린 칩 줄·표·배치도를 손가락처럼 끌 수 있게. 손가락(touch)은 브라우저가 원래 함
let DRAG = null;
const dragBox = el => {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const c = getComputedStyle(e),
      on = (o, a, b) => /auto|scroll/.test(o) && a > b + 1;
    if (on(c.overflowX, e.scrollWidth, e.clientWidth)) return e;
    if (e.classList.contains("bm-wrap") && on(c.overflowY, e.scrollHeight, e.clientHeight)) return e;
  }
  return null;
};
document.addEventListener("pointerdown", e => {
  DRAG = null;
  if (e.pointerType !== "mouse" || e.button || e.target.closest("input,select,textarea,.bv-big")) return;
  const box = dragBox(e.target);
  if (box) DRAG = { box, x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop, on: false };
});
document.addEventListener("pointermove", e => {
  if (!DRAG) return;
  if (!(e.buttons & 1)) return void (DRAG = null);
  const dx = e.clientX - DRAG.x,
    dy = e.clientY - DRAG.y;
  if (!DRAG.on && Math.hypot(dx, dy) < 6) return;
  DRAG.on = true;
  DRAG.box.scrollLeft = DRAG.l - dx;
  DRAG.box.scrollTop = DRAG.t - dy;
  e.preventDefault();
});
document.addEventListener("dragstart", e => DRAG && e.preventDefault());
document.addEventListener("selectstart", e => DRAG && DRAG.on && e.preventDefault());
// 끌고 난 뒤 손을 뗄 때 밑에 있던 칸·버튼이 눌리지 않게
document.addEventListener(
  "click",
  e => {
    if (DRAG && DRAG.on) {
      e.preventDefault();
      e.stopPropagation();
    }
    DRAG = null;
  },
  true
);
