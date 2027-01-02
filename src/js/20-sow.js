/* ================= 모돈 상태 ================= */
let EXCL = null,
  SIDX = null;
function sowState(id) {
  return memo("ss|" + id, () => sowState0(id));
}
function sowState0(id) {
  if (!SIDX) {
    SIDX = {};
    state.records.forEach(r => {
      if (
        r.data &&
        r.data.sow &&
        (r.type === "교배" || r.type === "임신확인" || r.type === "분만" || r.type === "이유" || r.type === "양자")
      )
        (SIDX[r.data.sow] = SIDX[r.data.sow] || []).push(r);
      if (r.type === "양자" && r.data.to) (SIDX[r.data.to] = SIDX[r.data.to] || []).push(r);
    });
  }
  const evs = (SIDX[id] || [])
    .filter(r => r.id !== EXCL)
    .sort((a, b) => a.workDate.localeCompare(b.workDate) || a.createdAt.localeCompare(b.createdAt));
  let st = {
    stage: "후보",
    since: null,
    mate: null,
    farrow: null,
    live: 0,
    farrows: 0,
    returns: 0,
    lastResult: "",
    pregEver: false
  };
  evs.forEach(e => {
    if (e.type === "교배") {
      if (!(st.stage === "교배" && diff(st.mate, e.workDate) <= 3))
        st = { ...st, stage: "교배", since: e.workDate, mate: e.workDate };
    } else if (e.type === "임신확인") {
      if (e.data.result === "임신") st = { ...st, stage: "임신", since: st.mate, pregEver: true };
      else st = { ...st, stage: "재교배", since: e.workDate, returns: st.returns + 1, lastResult: e.data.result };
    } else if (e.type === "분만")
      st = {
        ...st,
        stage: "포유",
        since: e.workDate,
        farrow: e.workDate,
        live: e.data.live,
        farrows: st.farrows + 1,
        pregEver: true
      };
    else if (e.type === "이유") st = { ...st, stage: "이유", since: e.workDate };
    else if (e.type === "양자" && st.stage === "포유")
      st = { ...st, foster: (st.foster || 0) + (e.data.to === id ? 1 : -1) * (+e.data.n || 0) };
  });
  return st;
}
// 이유두수 기본값 = 지금 포유 두수(실산 ± 양자 − 이번 산차에 이 복으로 적은 포유자돈 폐사)
// 예전엔 늘 11두라, 9두 키우는 모돈을 그대로 저장하면 경고 없이 11두로 들어감(밤 점검 2026-12-09)
function weanGuess(id) {
  const st = sowState(id);
  if (st.stage !== "포유" || !st.farrow) return null;
  const dead = recsOf("폐사")
    .filter(r => r.data.sow === id && r.data.stage !== "모돈" && r.workDate >= st.farrow)
    .reduce((s, r) => s + (+r.data.n || 0), 0);
  return Math.max(0, (+st.live || 0) + (+st.foster || 0) - dead);
}
const culledRec = id =>
  memo("cull", () => {
    const m = {};
    state.records.forEach(r => {
      if ((r.type === "도태" || sowDead(r)) && !m[r.data.sow]) m[r.data.sow] = r;
    });
    return m;
  })[id];
const activeSows = () => memo("act", () => state.sows.filter(s => !culledRec(s.id))).slice();
const STATUS_KEYS = [
  ["후보", "후보돈"],
  ["발정대기", "발정 대기"],
  ["확인전", "임신 확정 전"],
  ["임신", "임신"],
  ["분만임박", "분만 임박"],
  ["포유", "포유"],
  ["재발공태", "재발·공태"],
  ["도태예정", "도태 예정"],
  ["도태됨", "도태됨"]
];
function matchStatus(s, i, k) {
  if (k === "전체") return i.key !== "도태됨";
  if (k === "후보") return i.gilt;
  if (k === "도태예정") return !!s.cullPlan && i.key !== "도태됨";
  return i.key === k;
}

/* ================= 장기 무변동 ================= */
function stalls() {
  const T = state.cfgSt || CFG.st,
    out = [];
  activeSows().forEach(s => {
    const i = statusOf(s),
      d = i.d;
    const push = (why, sev = "warn") => out.push({ kind: "stall", s, i, why, sev });
    if (i.stage === "이유" && d >= T.weanNoMate && !reguHeld().has(s.id))
      push(tf("이유 후 {d}일째 교배 기록 없음", { d }), "bad");
    if (i.stage === "이유" && d >= 7 && s.loc === "분만사")
      push(tf("이유 후 {d}일째 위치가 분만사 (이동 기록 없음)", { d }));
    if (i.stage === "포유" && !weanSkip(s) && d >= T.farrowNoWean)
      push(tf("분만 후 {d}일째 이유 기록 없음", { d }), "bad");
    if (i.stage === "포유" && s.loc !== "분만사") push(tf("포유 중인데 위치가 {loc}", { loc: t(s.loc) }));
    if (i.stage === "교배" && d >= T.mateNoCheck) push(tf("교배 후 {d}일째 임신 확인 없음", { d }), "bad");
    if (i.stage === "임신" && d >= T.gestOver) push(tf("교배 후 {d}일째 분만 기록 없음", { d }), "bad");
    if (i.stage === "임신" && CFG.gest - d <= 3 && s.loc !== "분만사")
      push(tf("분만 {d}일 전인데 위치가 {loc}", { d: Math.max(CFG.gest - d, 0), loc: t(s.loc) }));
    if (i.stage === "후보" && s.intro && d >= T.giltNoMate) push(tf("후보돈 도입 후 {d}일째 교배 없음", { d }));
  });
  return out;
}

/* ================= 할 일 ================= */
const tdKey = (k, target) =>
  k === "task" ||
  k === "move" ||
  k === "horm" ||
  k === "lit" ||
  k === "annual" ||
  k === "feedchg" ||
  k === "handover" ||
  k === "hocheck" ||
  k === "bcsdue"
    ? `${k}|${target}`
    : `${TODAY}|${k}|${target}`;
const tdLog = key => (state.todoLog || {})[key];
function itemTarget(it) {
  if (it.hz) return it.hz.key;
  if (it.vcnt) return it.vcnt;
  if (it.mv) return it.mv.key;
  return it.rgm
    ? "rgm|" + it.rgm
    : it.rg
      ? "rg|" + it.rg
      : it.emp
        ? "emp|" + it.emp.f
        : it.fdv
          ? it.fdv.f
          : it.fc2
            ? it.fc2.k
            : it.cm
              ? it.cm.day + "|" + it.cm.type
              : it.ho
                ? it.ho.id
                : it.am
                  ? it.am.barn
                  : it.fc
                    ? it.fc.key
                    : it.feed
                      ? it.feed.f
                      : it.lit
                        ? it.lit
                        : it.ann
                          ? it.ann.key
                          : it.vx
                            ? it.s.id + "|" + it.vx.name
                            : it.t
                              ? it.t.id
                              : it.s
                                ? it.s.id
                                : it.b
                                  ? it.b.k + "|" + it.v.p.name
                                  : it.item
                                    ? it.item.id
                                    : it.order
                                      ? "semen"
                                      : it.day
                                        ? it.day.k
                                        : it.r.id;
}
function tdName(it) {
  if (it.hz) return it.hz.name;
  if (it.vcnt) return t("백신 재고 실사");
  if (it.mv) return `${bName(it.mv.b.k)} → ${it.mv.to}`;
  return it.rgm
    ? t("정시 교배")
    : it.rg
      ? t("레규메이트 급여")
      : it.emp
        ? it.emp.name + " 입고 확인"
        : it.fdv
          ? it.fdv.f + " 급여"
          : it.fc2
            ? it.fc2.k
            : it.cm
              ? kDate(it.cm.day) + " " + L(it.cm.type)
              : it.ho
                ? hoText(it.ho)
                : it.am
                  ? it.am.barn
                  : it.fc
                    ? bName(it.fc.b.k) + " " + it.fc.p.feed
                    : it.feed
                      ? it.feed.f + " 주문"
                      : it.lit
                        ? it.s.id + "번 " + it.name
                        : it.ann
                          ? it.ann.name
                          : it.vx
                            ? it.s.id + "번 " + it.vx.name
                            : it.t
                              ? it.t.title
                              : it.s
                                ? it.s.id + "번"
                                : it.b
                                  ? batchAt(it.b) + " " + it.v.p.name
                                  : it.item
                                    ? it.item.name
                                    : it.order
                                      ? "정액 주문"
                                      : it.day
                                        ? it.day.barn
                                        : it.r.data.barn;
}
function buildTodos() {
  return memo("bt", buildTodos0).slice();
}
function buildTodos0() {
  const g = {
    mate: [],
    remate: [],
    regunew: [],
    ret: [],
    preg: [],
    movein: [],
    farrow: [],
    wean: [],
    withdraw: [],
    cull: []
  };
  activeSows().forEach(s => {
    const i = statusOf(s);
    if (
      i.key === "발정대기" &&
      i.stage === "이유" &&
      !reguHeld().has(s.id) &&
      REF >= mateOn(i.since) &&
      i.d < state.cfgSt.weanNoMate
    )
      g.mate.push({
        s,
        i,
        label: `${t("이유")} D+${i.d}${taiWean(i.since) ? ` · ${taiWean(i.since).ai.time} ${t("한 번")}` : ""}`,
        sev: REF > addDays(mateOn(i.since), 1) ? "bad" : "warn"
      });
    if (i.key === "후보" && i.d >= 7 && i.d < state.cfgSt.giltNoMate)
      g.mate.push({ s, i, label: `${t("후보돈")} · ${t("도입")} ${i.d}${t("일째")}`, sev: "ok" });
    if ((i.stage === "재교배" && !reguHeld().has(s.id)) || isEmptySow(s, i))
      (isEmptySow(s, i) ? g.regunew : g.remate).push({
        s,
        i,
        label: i.stage === "이유" ? i.sub : `${t(i.lastResult)} ${kDate(i.since)}`,
        sev: "warn"
      });
    if (i.stage === "교배" && i.d >= CFG.returnCheck[0] && i.d < state.cfgSt.mateNoCheck) {
      const pd = FARM.pregDays,
        inP = i.d >= pd[0] && i.d <= pd[1];
      g.ret.push({
        s,
        i,
        label: `${t("교배")} D+${i.d}${inP ? " · " + t("진단 적기") : i.d > pd[1] ? " · " + t("진단 늦음") : ""}`,
        sev: i.d > pd[1] ? "bad" : inP ? "warn" : "ok"
      });
    }
    if (i.stage === "임신") {
      const due = addDays(i.mate, CFG.gest);
      if (REF >= moveinOn(due) && s.loc !== "분만사")
        g.movein.push({ s, i, label: `${t("분만 예정")} ${kDate(due)}`, sev: i.d >= CFG.gest - 3 ? "bad" : "warn" });
      if (i.d >= CFG.gest - 2 && i.d < state.cfgSt.gestOver)
        g.farrow.push({
          s,
          i,
          label:
            i.d > CFG.gest
              ? `${t("예정일")} ${i.d - CFG.gest}${t("일 지남")}`
              : i.d === CFG.gest
                ? t("오늘 예정")
                : `${CFG.gest - i.d}${t("일 후 예정")}`,
          sev: i.d > CFG.gest + 1 ? "bad" : "warn"
        });
    }
    if (i.stage === "포유" && !weanSkip(s) && REF >= weanOn(i.farrow) && i.d < state.cfgSt.farrowNoWean)
      g.wean.push({ s, i, label: `${t("포유")} ${i.d}${t("일")}`, sev: REF > weanOn(i.farrow) ? "bad" : "ok" });
    if (s.cullPlan && s.cullPlan.date <= addDays(REF, 7))
      g.cull.push({
        s,
        i,
        label: `${t("도태 예정")} ${kDate(s.cullPlan.date)} · ${s.cullPlan.reason}`,
        sev: s.cullPlan.date <= REF ? "bad" : "warn"
      });
  });
  recsOf("약품")
    .filter(r => r.data.withdraw)
    .forEach(r => {
      const d = diff(REF, r.data.withdraw);
      if (d >= 0 && d <= 7)
        g.withdraw.push({ r, label: `${t(r.data.barn)} · ${t("휴약 종료")} ${kDate(r.data.withdraw)}`, d, sev: "ok" });
    });
  const pending = deadPending();
  const tasks = (state.tasks || [])
    .filter(t => {
      const l = tdLog(tdKey("task", t.id));
      return !l || localDateOf(l.at) === TODAY;
    })
    .sort((a, b) => a.due.localeCompare(b.due))
    .map(tk => ({
      t: tk,
      label: `${tk.due < REF ? `${diff(tk.due, REF)}${t("일 지남")}` : tk.due === REF ? t("오늘") : kDate(tk.due)} · ${t("담당")} ${pName(tk.who)}`,
      sev: tk.due < REF ? "bad" : tk.due === REF ? "warn" : "ok"
    }));
  const sevOf = a => (a.some(x => x.sev === "bad") ? "bad" : a.some(x => x.sev === "warn") ? "warn" : "ok");
  return [
    { k: "pending", t: "폐사 조치 판단 대기", items: pending, act: "judge" },
    { k: "task", t: "폐사 후 조치", items: tasks, act: null },
    { k: "mate", t: "교배 대상 (이유 후 4일 · 후보돈)", items: g.mate, act: "교배" },
    { k: "regunew", t: "공태 모돈 레규 시작", items: g.regunew, act: "regunew" },
    { k: "remate", t: "재교배 대기 (재발·공태)", items: g.remate, act: "교배" },
    { k: "ret", t: "재발·임신 확인 (교배 18일~ · 진단 21~23일)", items: g.ret, act: "check" },
    { k: "movein", t: "분만사 입식 (분만 7일 전)", items: g.movein, act: "movein" },
    { k: "farrow", t: "분만 예정", items: g.farrow, act: "분만" },
    { k: "wean", t: "이유 예정 (포유 28일~)", items: g.wean, act: "이유" },
    { k: "cull", t: "도태 예정", items: g.cull, act: "cull" },
    { k: "withdraw", t: "휴약 종료 예정", items: g.withdraw, act: null },
    ...extraTodos()
  ]
    .map(x => ({ ...x, items: x.items.filter(it => !dfHidden(x.k, it)) })) // 날짜를 정해 미룬 일(41b)
    .filter(x => x.items.length)
    .map(x => ({ ...x, sev: sevOf(x.items) }));
}
const leftOf = x =>
  x.k === "pending" ? x.items.length : x.items.filter(it => !tdLog(tdKey(x.k, itemTarget(it)))).length;

/* ================= 마감 ================= */
function dayStatus(day, type) {
  const n = state.records.filter(r => r.type === type && r.workDate === day).length;
  if (n) return { s: "ok", n };
  if (state.zero[day] && state.zero[day][type]) return { s: "zero", n: 0 };
  return { s: "miss", n: 0 };
}

/* ================= 요약 문장 ================= */
