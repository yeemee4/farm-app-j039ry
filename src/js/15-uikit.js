/* ================= 아이콘 · 테스트 라벨 ================= */
// 입력 종류 아이콘은 그림 타일(src/icons/<종류>.png) 하나뿐(대표 2027-01-01, 다른 모양·고르는 설정은 없앰).
// 그림이 아직 없는 종류만 src/icons/<종류>.svg, 그것도 없으면 TYPES 의 글자(s).
function icon(type, sm) {
  const T = TYPES[type] || { c: "var(--muted)", s: "?" },
    svg = ICON_SVG[type];
  if (ICON_IMG[type]) return `<span class="ic${sm ? " sm" : ""} tile"><img src="${ICON_IMG[type]}" alt=""></span>`; // 그림 아이콘 src/icons/<종류>.png
  const tile = svg && svg.includes("data-tile"); // 배경까지 그린 그림 아이콘(귀여운 그림 스타일)
  return `<span class="ic${sm ? " sm" : ""}${svg ? " svg" : ""}${tile ? " tile" : ""}" style="background:${tile ? "transparent" : T.c}">${svg || T.s}</span>`;
}

// 테스트 라벨(포스트잇): 화면 구역마다 H3, P2 같은 번호를 붙여 "여기!"라고 지목하기 쉽게 한다.
// 정식 배포 때는 python3 tools/build.py --no-tags 로 빼고 만든다.
const TAG_SEL =
  ".pagehd,.sec-t,.panel,.card,.banner,.warnbox,.datebar,.seg,.chipwrap,.dtbl,.setrow,.qgrid>*,.more>*,.sowgrid,.statusrow,.sh-hd,.wxcard,.d-card,.d-top,.todo,.srow,.bd-head,.bd-kpi,.bd-main>*,.bd-side>*,.bd-right>*,.bd-foot,[data-tagme]";
const TAG_PRE = {
  home: "H",
  sows: "M",
  sow: "MD",
  input: "I",
  batch: "G",
  stats: "S",
  board: "TV",
  settings: "E",
  more: "R",
  drug: "Y",
  timeline: "T",
  criteria: "C",
  guide: "GU",
  morning: "AM",
  cal: "CA",
  count: "CN",
  feedset: "FS",
  feedchk: "FC",
  gfeed: "GF",
  gestset: "GS",
  barnmap: "BM",
  bcsmap: "BC"
};
let tagOn = (() => {
    try {
      const v = localStorage.getItem("farm-tags");
      return v ? v === "1" : BUILD_TAGS;
    } catch (e) {
      return BUILD_TAGS;
    }
  })(),
  tagRaf = 0;
function tagsApply() {
  tagRaf = 0;
  document.body.classList.toggle("tagson", tagOn);
  const tb = $("#tagBtn");
  if (tb) tb.hidden = !BUILD_TAGS;
  if (!tagOn) return;
  const pre = document.body.classList.contains("login")
    ? "L"
    : TAG_PRE[typeof tab !== "undefined" ? tab : ""] ||
      String(tab || "X")
        .slice(0, 2)
        .toUpperCase();
  const run = (root, p) => {
    let n = 0;
    if (root)
      root.querySelectorAll(TAG_SEL).forEach(el => {
        const v = p + ++n;
        if (el.dataset.tag !== v) el.dataset.tag = v;
      });
  };
  run($("#view"), pre);
  run($("#sheetRoot"), "P");
  let n = 0;
  document.querySelectorAll(".tabs .in>*").forEach(el => {
    const v = "탭" + ++n;
    if (el.dataset.tag !== v) el.dataset.tag = v;
  });
  const h = $(".hd");
  if (h && h.dataset.tag !== "상단") h.dataset.tag = "상단";
}
function tagsToggle() {
  tagOn = !tagOn;
  try {
    localStorage.setItem("farm-tags", tagOn ? "1" : "0");
  } catch (e) {}
  tagsApply();
}
new MutationObserver(() => {
  if (!tagRaf) tagRaf = requestAnimationFrame(tagsApply);
}).observe(document.body, { childList: true, subtree: true });
