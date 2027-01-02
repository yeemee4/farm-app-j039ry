/* ===== 분만사 칸에 이유자돈 모아 두기 (대표 2027-01-02 ‘모돈을 뺀 뒤에 돼지를 모아 놓는다’ · ‘옵션’) =====
   빈 칸을 누르면 모돈 넣기가 먼저, 이유자돈은 그 밑 작은 선택 버튼(openStall 42b). 두수 = 방과 같은 자리 state.penN["분만사|칸"]
   (setPenN 62b · 그 뒤 그 칸 폐사만큼 penCnt 42c 에서 빠짐). 모돈이 든 칸에는 안 보임, 모돈을 넣을 때는 비울지 물음(wpOut) */
const WP_BARN = "분만사";
const wpCnt = (b, id) => (b === WP_BARN && id ? penCnt(b, id) : 0);
const wpMine = v => can("admin") || !wpCnt(...v.split("|")) || (state.wpBy || {})[v] === ME;
const wpSet = (v, n) => {
  setPenN(v, n);
  if (n) (state.wpBy = state.wpBy || {})[v] = ME;
  else if (state.wpBy) delete state.wpBy[v];
};
// 모돈이 들어올 칸: 새끼가 남아 있으면 나갔는지 묻고 비움. 아니라고 하면 false
function wpOut(b, id) {
  const n = wpCnt(b, id);
  if (!n) return true;
  if (!wpMine(b + "|" + id)) return (toast(actNo("wpSave")), false);
  if (!confirm(`${t(b)} ${id} · ${t("이유자돈")} ${n}${t("두")}: ${t("새끼가 모두 나갔나요? 이 칸을 비웁니다.")}`))
    return false;
  wpSet(b + "|" + id, 0);
  return true;
}
const wpSheet = (ti, h) =>
  ($("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sh-hd"><h2>${ti}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd">${h}</div></div></div>`);
const wpStep = (id, l, n) =>
  `<div class="panel"><div class="setrow"><span><b>${t(l)}</b></span><div class="stepper"><button type="button" data-a="vxN" data-v="-1" aria-label="${t("줄이기")}">−</button><input type="number" inputmode="numeric" min="0" id="${id}" value="${n || ""}" placeholder="0" aria-label="${t(l)}"><button type="button" data-a="vxN" data-v="1" aria-label="${t("늘리기")}">+</button></div></div></div>`;
const wpTi = (b, id) => `${esc(t(b))} ${id}${t("번 칸")}`;
// 새끼가 든 칸을 눌렀을 때
function wpOpen(b, id) {
  const v = `${b}|${id}`,
    n = wpCnt(b, id),
    D = recsOf("폐사").filter(
      r =>
        r.data.barn === b && r.data.pen === id && !r.data.sow && r.data.stage !== "모돈" && diff(r.workDate, TODAY) < 7
    ),
    ok = !ROOKIE && wpMine(v);
  wpSheet(
    wpTi(b, id),
    `<div class="pen-big">${t("이유자돈")} ${n}${t("두")}</div>${D.length ? `<div class="sec-t">${t("최근 7일 폐사")} <span>${sumN(D)}${t("두")}</span></div>${deadRows(D)}` : ""}<div class="acts">${deadBtn(b, id)}${ok ? `<button class="act" type="button" data-a="wpMove" data-v="${v}">${t("옮기기")}</button><button class="act" type="button" data-a="wpClear" data-v="${v}">${t("비우기")}</button>` : ""}</div>${ok ? `${wpStep("wpN", "두수", n)}<button class="save" type="button" data-a="wpSave" data-v="${v}">${t("저장")}</button><div class="sec-t">${t("모돈이 들어오면")}</div><button class="act" type="button" data-a="wpSow" data-v="${v}" style="width:100%;padding:13px">${t("모돈 넣기")}</button>` : ""}`
  );
}
Object.assign(A, {
  // 빈 칸 팝업의 선택 버튼
  wpNew: v =>
    wpSheet(
      `${wpTi(...v.split("|"))} · ${t("이유자돈")}`,
      `${wpStep("wpN", "몇 두인가요?", 0)}<button class="save" type="button" data-a="wpSave" data-v="${v}">${t("저장")}</button>`
    ),
  wpSave: v => {
    const [b, id] = v.split("|"),
      n = Math.round(+$("#wpN").value || 0);
    if (n < 1) return toast(t("두수를 넣어 주세요"));
    if (n !== wpCnt(b, id)) wpSet(v, n);
    save();
    closeSheet();
    keepScroll(render);
    toast(`${t(b)} ${id} · ${t("이유자돈")} ${n}${t("두")} ${t("저장했습니다")}`);
  },
  wpClear: v => {
    const [b, id] = v.split("|");
    if (!wpOut(b, id)) return;
    save();
    closeSheet();
    keepScroll(render);
  },
  wpSow: v => {
    const [b, id] = v.split("|");
    if (!wpOut(b, id)) return;
    save();
    keepScroll(render);
    openStall(b, id);
  },
  // v = 돈사|칸|옮길 돈사
  wpMove: v => {
    const [b, id, to] = v.split("|"),
      tb = to || "자돈사",
      n = +($("#wpM") || {}).value || wpCnt(b, id),
      occ = barnOcc(b).occ,
      L = tb === b ? stallsOf(b).filter(x => x.id !== id && !occ[x.id]) : pensOf(tb);
    wpSheet(
      `${wpTi(b, id)} · ${t("옮기기")}`,
      `${wpStep("wpM", "두수", n)}<div class="chipwrap">${[b, ...PEN_BARNS()].map(x => `<button type="button" class="chip ${x === tb ? "on" : ""}" data-a="wpMove" data-v="${b}|${id}|${esc(x)}">${esc(t(x))}</button>`).join("")}</div><div class="sec-t">${t("옮길 곳을 누르세요")}</div><div class="chipwrap">${L.map(
        x => {
          const c = penCnt(tb, x.id);
          return `<button type="button" class="chip" data-a="wpTo" data-v="${b}|${id}|${esc(tb)}|${x.id}">${x.id}${tb === b ? "" : t("방")}${c ? ` <small>${c}${t("두")}</small>` : ""}</button>`;
        }
      ).join("")}</div>`
    );
  },
  wpTo: v => {
    const [b, id, tb, tid] = v.split("|"),
      n = Math.round(+$("#wpM").value || 0),
      has = wpCnt(b, id);
    if (n < 1) return toast(t("두수를 넣어 주세요"));
    if (n > has) return toast(tf("지금 {a}두인데 {b}두를 넣었습니다.", { a: has, b: n }));
    const k = `${tb}|${tid}`,
      sum = penCnt(tb, tid) + n;
    if (!(tb === WP_BARN ? wpMine(k) : penMine(k))) return toast(actNo("wpSave"));
    tb === WP_BARN ? wpSet(k, sum) : setPenN(k, sum);
    wpSet(`${b}|${id}`, has - n);
    save();
    closeSheet();
    keepScroll(render);
    toast(`${t(b)} ${id} → ${t(tb)} ${tid} · ${n}${t("두")} ${t("저장했습니다")}`);
  }
});
