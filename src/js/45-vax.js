/* ================= v0.4 · 백신 엔진 (모돈·후보돈·연간·복별 처치) ================= */
// 기록 이름 → 재고 품목 이름들
// 백신 이름 → 제품 목록 (표는 화면마다 한 번만 만듦 · 같은 이름이 또 나오면 앞의 것)
function vaxProds(name) {
  const T = memo("vxp", () => {
    const o = {};
    [...FARM.vax.annual, ...FARM.vax.gilt, ...FARM.vax.late, ...FARM.vax.piglet].forEach(x => {
      if (!Object.prototype.hasOwnProperty.call(o, x.name)) o[x.name] = [].concat(x.prod);
    });
    return o;
  });
  return Object.prototype.hasOwnProperty.call(T, name) ? T[name].slice() : [name];
}
const sowVaxDone = (id, name, from) =>
  recsOf("백신").some(r => r.data.sow === id && r.data.name === name && r.workDate >= from);
// 연간 일괄: 그 달 n째 주 월요일
function annualDate(y, m, w) {
  return addDays(
    weekStart(`${y}-${pad(m)}-01`),
    (w - 1) * 7 + (weekStart(`${y}-${pad(m)}-01`) < `${y}-${pad(m)}-01` ? 7 : 0)
  );
}
function vaxTodos() {
  const lit = [],
    svax = [],
    ann = [];
  activeSows().forEach(s => {
    const i = statusOf(s);
    // 복별 처치 (포유 중)
    if (i.stage === "포유")
      FARM.vax.litter.forEach(v => {
        const d = diff(i.farrow, REF),
          on = litOn(i.farrow, v);
        if (REF < on) return;
        const key = `${s.id}|${i.farrow}|${v.day}`,
          lg = tdLog(tdKey("lit", key));
        if (lg && localDateOf(lg.at) !== TODAY) return;
        lit.push({
          s,
          i,
          lit: key,
          name: v.name,
          label: `${tn(v.name)} · ${t("분만")} ${kDate(i.farrow)} (${d}${t("일령")})`,
          sev: REF > addDays(on, 1) ? "bad" : "warn"
        });
      });
    // 임신 말기 (분만 예정일 기준)
    if (i.stage === "임신" || (i.stage === "교배" && i.d >= FARM.pregDays[0])) {
      const due = addDays(i.mate, CFG.gest);
      FARM.vax.late.forEach(v => {
        const on = lateOn(due, v);
        if (REF < on || sowVaxDone(s.id, v.name, i.mate)) return;
        svax.push({
          s,
          i,
          vx: v,
          label: `${tn(v.name)} · ${kDate(on)}${v.note ? " · " + t(v.note) : ""}`,
          sev: REF > addDays(on, 3) ? "bad" : "warn"
        });
      });
    }
    // 후보돈 입식 백신
    if (s.gilt && s.intro && i.key === "후보")
      FARM.vax.gilt.forEach(v => {
        const on = addDays(s.intro, v.day);
        if (REF < addDays(on, -1) || sowVaxDone(s.id, v.name, s.intro)) return;
        svax.push({
          s,
          i,
          vx: v,
          label: `${t("후보")} ${tn(v.name)} · ${t("입식")} ${v.day}${t("일")} (${kDate(on)})`,
          sev: REF > addDays(on, 3) ? "bad" : "warn"
        });
      });
  });
  // 연간 일괄 (웅돈·모돈·후보돈 전체)
  const y = +REF.slice(0, 4);
  [y - 1, y].forEach(yy =>
    FARM.vax.annual.forEach(v =>
      v.when.forEach(([m, w, r]) => {
        const on = annualDate(yy, m, w);
        const key = `${v.name}|${on}`,
          df = (state.defer || {})["annual|" + key], // 미룬 날이 있으면 그날부터 3주 동안 나옴(41b)
          from = df ? df.to : on;
        if (REF < on || diff(from, REF) > 21) return;
        const lg = tdLog(tdKey("annual", key));
        if (lg && localDateOf(lg.at) !== TODAY) return;
        ann.push({
          ann: { key, name: `${v.name} ${r}`, on },
          label: `${kDate(on)} ${t("주")} · ${t("웅돈·모돈·후보돈")} ${activeSows().length}${t("두")}`,
          sev: diff(from, REF) > 6 ? "bad" : "warn"
        });
      })
    )
  );
  return [
    { k: "lit", t: "복별 처치 (3일째)", items: lit, act: null },
    { k: "svax", t: "모돈·후보돈 백신", items: svax, act: "백신" },
    { k: "annual", t: "연간 일괄 백신", items: ann, act: null }
  ];
}
