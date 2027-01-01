/* ================= v0.5 · 모돈 탭: 2칸 카드 · 정렬 · 돈사 필터 ================= */
const SOW_SORTS = [
  ["번호", "번호순"],
  ["임신", "임신일령 ↑"],
  ["발정", "발정 D-day 순"],
  ["분만", "분만 예정 순"],
  ["산차", "산차 많은 순"]
];
// 발정 예상까지 남은 일수: 이유 후 5일 · 교배 후 21일(재발 확인) · 재발·공태는 바로
function heatLeft(i) {
  if (i.stage === "이유") return 5 - i.d;
  if (i.stage === "교배") return CFG.returnCheck[0] + 3 - i.d;
  if (i.stage === "재교배") return 0;
  if (i.key === "후보") return 0;
  return null;
}
function sortSows(list) {
  const k = ui.sowSort || "번호",
    big = 1e6,
    v = x => {
      const i = x.i;
      if (k === "임신") return i.stage === "임신" || i.stage === "교배" ? i.d : big;
      if (k === "발정") {
        const h = heatLeft(i);
        return h === null ? big : Math.abs(h) * (h < 0 ? 0.5 : 1);
      }
      if (k === "분만") return i.stage === "임신" ? CFG.gest - i.d : big;
      if (k === "산차") return -(i.parity || 0);
      return 0;
    };
  return [...list].sort((a, b) => v(a) - v(b) || a.s.id.localeCompare(b.s.id));
}
function sowTools() {
  const L = ["전체", ...SOW_LOCS];
  return `<div class="sowtools"><label class="sel"><span>${t("정렬")}</span><select data-ch="sowSort" aria-label="${t("정렬")}">${SOW_SORTS.map(([k, l]) => `<option value="${k}" ${(ui.sowSort || "번호") === k ? "selected" : ""}>${t(l)}</option>`).join("")}</select></label><label class="sel"><span>${t("돈사")}</span><select data-ch="sowLoc" aria-label="${t("돈사")}">${L.map(l => `<option value="${esc(l)}" ${(ui.sowLoc || "전체") === l ? "selected" : ""}>${t(l)}</option>`).join("")}</select></label></div>`;
}
// 다음에 할 일 [이름, 날짜] — 모돈 카드 큰 글씨 ‘임신검정 D−9’(대표 2026-12-31). 정해진 날이 없으면 null(지금 상태를 그대로)
function sowNext(s, i) {
  if (i.key === "도태됨") return null;
  if (i.stage === "교배") return ["임신검정", addDays(i.mate, FARM.pregDays[0]), FARM.pregDays[1] - FARM.pregDays[0]];
  if (i.stage === "임신") {
    const due = addDays(i.mate, CFG.gest),
      L = FARM.vax.late
        .filter(v => !sowVaxDone(s.id, v.name, i.mate))
        .map(v => [`${tn(v.name.split(" (")[0])} ${t("백신")}`, lateOn(due, v)]);
    if (s.loc !== "분만사") L.push(["분만사 입식", moveinOn(due)]);
    return L.filter(x => x[1] >= REF && x[1] < due).sort((a, b) => a[1].localeCompare(b[1]))[0] || ["분만", due];
  }
  if (i.stage === "포유") {
    if (nurseNow(s)) return null;
    return ["이유", s.weanHold && s.weanHold.until >= REF ? s.weanHold.until : weanOn(i.farrow)];
  }
  // 교배 기다리는 모돈: 레규메이트 그룹이면 그 일정이 먼저
  const g = reguGroups()
    .filter(r => r.data.sows.includes(s.id) && (!i.since || r.data.start >= i.since))
    .sort((a, b) => b.data.start.localeCompare(a.data.start))[0];
  if (g) {
    const end = addDays(g.data.start, g.data.days - 1),
      M = reguMating(g.data).map(m => m.date),
      last = M[M.length - 1];
    if (end >= REF) return ["레규 끝", end];
    if (diff(last, REF) <= 7) return ["교배", M[0], diff(M[0], last)];
  }
  if (isEmptySow(s, i)) return ["레규 시작", REF];
  return i.stage === "이유" ? ["교배", mateOn(i.since)] : null;
}
// [글, 늦었는지]. 셋째 값 = 며칠 동안 해도 되는지(임신검정 21~23일째)
function sowNextTxt(s, i) {
  const x = sowNext(s, i);
  if (!x) return [i.sub, false];
  const n = diff(REF, x[1]),
    late = -n - (x[2] || 0);
  if (n > 0) return [`${t(x[0])} D−${n}`, false];
  return late > 0 ? [`${t(x[0])} +${late}${t("일 지남")}`, true] : [`${t("오늘")} ${t(x[0])}`, false];
}
// 할 일은 크게(sowNextTxt), 했던 일은 작게(대표 2026-12-31). 같은 글이면 안 씀
const sowDid = (s, i) => (i.sub && sowNextTxt(s, i)[0] !== i.sub ? `<div class="sow-meta">${i.sub}</div>` : "");
function sowTile(s, i) {
  const [nx, late] = sowNextTxt(s, i);
  return `<button type="button" class="stile ${i.key === "도태됨" ? "culled" : ""}" data-a="sowd" data-v="${s.id}"><span class="st-top"><b>${s.id}</b><span class="stage ${i.cls}">${i.label}</span></span><span class="st-sub ${late ? "late" : ""}">${nx}</span><span class="st-meta">${nx !== i.sub && i.since ? i.sub + " · " : ""}${i.gilt ? t("후보돈") : i.parity + t("산")} · ${esc(t(s.loc))}${i.heat ? ` · <em>${t("발정 관찰")}</em>` : ""}${reguNow()[s.id] ? ` · <em>${t("레규")} ${reguNow()[s.id]}${t("일째")}</em>` : ""}${s.cullPlan && i.key !== "도태됨" ? ` · <em>${t("도태 예정")}</em>` : ""}${ui.sf === "도태후보" ? `<br><em>${esc(cullWhy(s) || "")}</em>` : ""}</span></button>`;
}
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.ch;
  if (k === "sowSort" || k === "sowLoc") {
    ui[k] = e.target.value;
    render();
  }
});
