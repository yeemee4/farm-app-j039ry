/* ================= 할 일 미루기 (대표 2027-01-01 ‘미루더라도 어느 날짜로 미뤘는지 정할 수 있어야’) =================
   state.defer[‘묶음|대상’] = {to 날짜, k, n 이름, by, at} · 그 날짜 전까지 할 일·퀘스트·알림에서 빠지고 그날 다시 나옴 · 주간 달력에 표시
   거르는 곳은 buildTodos0(20) 한 곳. 매일 그날 해야 하는 일은 못 미룸(NO_DEFER) */
const NO_DEFER = ["am", "feedchk", "closemiss", "regu", "regumate", "pending", "order", "hocheck"];
const dfKey = (k, it) => `${k}|${itemTarget(it)}`;
const dfOf = (k, it) => (state.defer || {})[dfKey(k, it)];
const dfHidden = (k, it) => {
  const d = dfOf(k, it);
  return !!d && d.to > REF;
};
const dfCan = k => can("assign") && !ROOKIE && !NO_DEFER.includes(k);
// 아직 안 온 미룬 일 [[열쇠, 내용]] 가까운 날짜부터
const dfList = () =>
  Object.entries(state.defer || {})
    .filter(([, d]) => d.to > TODAY)
    .sort((a, b) => a[1].to.localeCompare(b[1].to));
const dfTitle = k => t((TODO_KINDS.find(x => x[0] === k) || [k, k])[1]);
// 미루기 버튼(누르면 날짜 고르기) · key = 항목 열쇠 또는 ‘묶음|*’(남은 것 모두)
function dfBtn(key, label) {
  if (ui.df !== key)
    return `<button type="button" class="act" data-a="dfOpen" data-v="${esc(key)}">📅 ${t(label)}</button>`;
  return `<div class="panel"><b>${t("언제로 미룰까요?")}</b><div class="chipwrap">${[
    [1, "내일"],
    [3, "3일 뒤"],
    [7, "1주 뒤"],
    [14, "2주 뒤"]
  ]
    .map(
      ([n, l]) =>
        `<button type="button" class="chip wrap" data-a="dfSet" data-v="${esc(key)}" data-k="${addDays(TODAY, n)}">${t(l)} ${kDate(addDays(TODAY, n))}</button>`
    )
    .join(
      ""
    )}</div><div class="row2"><input type="date" id="dfDate" min="${addDays(TODAY, 1)}" max="${addDays(TODAY, 180)}" aria-label="${t("미룰 날짜")}"><button type="button" class="act pri" data-a="dfSet" data-v="${esc(key)}">${t("이 날짜로")}</button><button type="button" class="act" data-a="dfOpen" data-v="">${t("취소")}</button></div></div>`;
}
function dfBox() {
  const L = dfList();
  if (!L.length || ROOKIE) return "";
  return `<div class="sec-t">${t("미룬 일")} <span>${L.length}</span></div><div class="panel">${L.map(
    ([key, d]) =>
      `<div class="setrow"><span><b>${kDate(d.to)}</b> · ${esc(d.n)}<br><small class="sow-meta">${dfTitle(d.k)} · ${esc(pName(d.by))}</small></span>${can("assign") ? `<button type="button" class="act" data-a="dfBack" data-v="${esc(key)}">${t("오늘로 되돌리기")}</button>` : ""}</div>`
  ).join("")}</div>`;
}
Object.assign(A, {
  dfOpen: v => {
    ui.df = v || null;
    keepScroll(reopen);
  },
  dfSet: (v, el) => {
    const k = v.split("|")[0],
      to = el.dataset.k || $("#dfDate").value;
    if (!dfCan(k)) return;
    if (!vxDay(to) || to <= TODAY) return toast(t("내일부터 고를 수 있습니다"));
    const x = buildTodos().find(q => q.k === k),
      L = x ? x.items.filter(it => !tdLog(tdKey(k, itemTarget(it))) && (v === k + "|*" || dfKey(k, it) === v)) : [];
    state.defer = state.defer || {};
    L.forEach(it => {
      state.defer[dfKey(k, it)] = { to, k, n: tdName(it), by: state.user, at: new Date().toISOString() };
    });
    ui.df = null;
    save();
    render();
    reopen();
    toast(`${kDate(to)} ${t("로 미뤘습니다")}`);
  },
  dfBack: v => {
    delete state.defer[v];
    save();
    keepScroll(render);
  }
});
