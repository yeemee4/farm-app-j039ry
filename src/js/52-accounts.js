/* ================= v0.3 · 목록·계정·권한 ================= */
const SEMENS = ["듀록 정액", "요크셔 정액", "랜드레이스 정액", "자연교배"],
  DESTS = ["○○도축장", "△△공판장"];
const LISTDEF = {
  barns: ["돈사", BARNS],
  causes: ["폐사 원인", CAUSES],
  actions: ["조치 종류", ACTIONS],
  semens: ["정액·교배 방법", SEMENS],
  dests: ["출하처", DESTS],
  cull: ["도태 사유", CULL_REASONS]
};
const LISTFIELDS = {
  barns: ["barn", "from", "to"],
  causes: ["cause"],
  semens: ["semen"],
  dests: ["dest"],
  cull: ["reason"]
};
const mkList = a => a.map(n => ({ n, h: false }));
function syncLists() {
  if (!state.lists) return;
  Object.keys(LISTDEF).forEach(k => {
    const arr = LISTDEF[k][1],
      L2 = state.lists[k];
    if (!L2) return;
    arr.length = 0;
    L2.filter(x => !x.h).forEach(x => arr.push(x.n));
  });
  WORKERS.length = 0;
  (state.accounts || []).filter(a => a.active).forEach(a => WORKERS.push(a.name));
}
let ME = null;
const SKEY = KEY + "-session";
const me = () => (state.accounts || []).find(a => a.id === ME && a.active);
const ROLE = { admin: "대표", leader: "팀장", worker: "직원" };
// 사람 이름 (대표 2027-01-01 ‘그 페이지에 있는 언어가 그 나라 말이어야 해’): 한국어는 그대로 · 외국어 화면에서는 직함만 번역하고,
// 로마자가 같이 있으면 로마자만(‘ABC 가나’ → ABC), 한글뿐이면 소리 나는 대로 로마자로
function roman(s) {
  const C = "g kk n d tt r m b pp s ss  j jj ch k t p h".split(" "),
    V = "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" "),
    E = " k k k n n n t l k m l l l p l m p p t t ng t t k t p t".split(" ");
  const out = [...s].map(c => {
    const n = c.charCodeAt(0) - 0xac00;
    return n < 0 || n > 11171 ? c : C[Math.floor(n / 588)] + V[Math.floor((n % 588) / 28)] + E[n % 28];
  });
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  return s.length > 1 && s.length < 5 ? cap(out[0]) + " " + cap(out.slice(1).join("")) : cap(out.join(""));
}
function pName(name) {
  const n = String(name || "");
  if (LANG === "ko" || !/[가-힣]/.test(n)) return n;
  const w = n.split(/\s+/),
    lat = w.some(x => /[A-Za-z]/.test(x));
  return w
    .filter(x => !(lat && /[가-힣]/.test(x)))
    .map(x => (/[가-힣]/.test(x) ? (t(x) !== x ? t(x) : roman(x)) : x))
    .join(" ");
}
// 직함 + 이름: ‘대표 ○○○’ · ‘직원 ABC 가나’. 이름에 직함이 이미 있으면 한 번만
function pTitle(a) {
  if (a.role === "admin")
    return `${t(ROLE.admin)} ${(me() || {}).role === "admin" ? pName(state.bossName) : ""}`.trim(); // 이름은 대표 화면에만
  const r = ROLE[a.role],
    n = String(a.name || "")
      .split(/\s+/)
      .filter(x => x !== r)
      .join(" ");
  return `${t(r)} ${pName(n)}`.trim();
}
// 고칠 권한(대표 2027-01-01): 설정·대표가 넣은 정보 = 대표만 · 직원은 자기가 만든 것만 고치기·지우기·옮기기, 나머지는 보기
// uid = 만든 계정(이름이 바뀌어도 그대로) · uid 가 없는 옛 기록은 이름으로(바꾸기 전 이름 = state.accWas)
function mineR(r) {
  const m = me();
  if (!r || !m) return false;
  return r.uid ? r.uid === m.id : r.user === m.name || ((state.accWas || {})[m.id] || []).includes(r.user);
}
const sowMine = id => can("admin") || (state.sows.find(x => x.id === id) || {}).by === ME;
// 방 정보(주령·두수): 비어 있거나 자기가 넣은 방만
const penMine = v => {
  const [b, id] = v.split("|");
  return (
    can("admin") || ((state.penAge || {})[v] || {}).by === ME || (penWeeks(b, id) == null && !(state.penN || {})[v])
  );
};
// 방에 남이 놓은 백신 기록이 있으면 비우기·옮기기 못 함
const penVaxMine = v => {
  const [b, id] = v.split("|");
  return !recsOf("돈군백신").some(r => r.data.barn === b && (r.data.pens || []).includes(id) && !mineR(r));
};
// 대표만 누를 수 있는 것(설정·기준) — 직원 화면에서는 버튼이 안 보이고 값만 보임
const BOSS_ACTS =
  "realCopy stStep tdMust tdRank supDose supNum gfOv gfWhy gfOvClr parG fOpt fCut holiAdd holiDel intk intkReset binSpec binDens fcByT flReset gSet gReset pySave memoEdit memoSave assign wdStep skPar skParSave itemHide niSave cfgStage cfgProg cfgSemen dashTog dashMove sgoal dashGoal closeBy accName accLang accActive naSave listHide listAdd qHide cfgDead bkSave mbAdd mbDel restoreOk cullR bmShow bmThird bmIss stOn stMv stReset suEmpty suApply syNotif alTest alTestOff peOpen peSave scEdit wkEdit wkSet wkBi taiTog reguStop reguUnstop".split(
    " "
  );
const recId = id => state.records.find(x => x.id === id);
const OWN_ACTS = {
  edit: v => can("edit", recId(v)),
  editRec: v => can("edit", recId(v)),
  del: v => can("delete", recId(v)),
  delOk: v => can("delete", recId(v)),
  decReset: v => can("edit", recId(v)),
  loc: (v, el) => sowMine(el.dataset.sow),
  bmMove: v => sowMine(v),
  stallPut: v => sowMine(v.split("|")[2]),
  stallNew: v => !v.split("|")[2] || sowMine(v.split("|")[2]),
  penSave: penMine,
  pvClear: v => penMine(v) && penVaxMine(v),
  pvMove: v => !v || (penMine(v) && penVaxMine(v)),
  baPen: penMine,
  wpSave: v => wpMine(v),
  wpClear: v => wpMine(v),
  wpSow: v => wpMine(v),
  wpMove: v => wpMine(v.split("|").slice(0, 2).join("|")),
  wpTo: v => wpMine(v.split("|").slice(0, 2).join("|")),
  amOpen: v => !amDay(TODAY)[v] || can("edit", amDay(TODAY)[v]),
  wkDone: v => {
    const l = (state.todoLog || {})[wkKey(v)];
    return !l || can("edit", l);
  }
};
const actOk = (a, v, el) => can("admin") || (!BOSS_ACTS.includes(a) && (!OWN_ACTS[a] || OWN_ACTS[a](v || "", el)));
const actNo = a =>
  t(BOSS_ACTS.includes(a) ? "대표만 바꿀 수 있습니다" : "내가 넣은 것만 고칠 수 있습니다. 대표님께 말씀해 주세요.");
document.head.insertAdjacentHTML(
  "beforeend",
  `<style>${BOSS_ACTS.map(a => `body.staff [data-a="${a}"]:not(.on)`).join(",")}{display:none!important}</style>`
);
function can(x, r) {
  const m = me();
  if (!m) return false;
  const R = m.role;
  if (x === "admin") return R === "admin";
  if ((x === "edit" || x === "delete") && r) return R === "admin" || mineR(r);
  return R !== "worker"; // delete · cull · assign
}
const navLabel = k =>
  (ROOKIE && k === "sows" && t("모돈 현황판")) || // 신입 직원용 화면(75)
  (state.labels && state.labels.nav && state.labels.nav[k]) ||
  t(k === "more" ? "더보기" : NAV.find(n => n[0] === k)[1]);

/* ================= v0.3 · 상태 문구 (번역) ================= */
function statusOf(s) {
  return memo("st|" + s.id, () => statusOf0(s));
}
function statusOf0(s) {
  const st = sowState(s.id),
    c = culledRec(s.id),
    parity = s.baseParity + st.farrows;
  const gilt = !!s.gilt && !st.pregEver;
  if (c)
    return {
      ...st,
      parity,
      gilt: false,
      key: "도태됨",
      label: t(c.type === "폐사" ? "폐사" : "도태됨"),
      sub: `${kDate(c.workDate)} · ${c.type === "폐사" ? t(c.data.cause) : c.data.reason}`,
      cls: "x",
      heat: false,
      d: 0
    };
  let key,
    label,
    sub,
    cls,
    heat = false,
    d = 0;
  if (st.stage === "후보" && s.baseParity > 0 && !s.gilt) {
    // 경산돈인데 앱에 번식 기록이 아직 없음(산차만 넣음, 대표 2026-12-31) → 후보돈이 아니라 발정 대기
    key = "발정대기";
    label = t("발정 대기");
    sub = `${s.baseParity}${t("산")} · ${t("기록 없음")}`;
    cls = "c-wean";
  } else if (st.stage === "후보") {
    d = s.intro ? diff(s.intro, REF) : 0;
    key = "후보";
    label = t("후보돈");
    sub = s.intro ? `${t("도입")} ${d}${t("일")}` : "-";
    cls = "c-gilt";
  } else if (st.stage === "이유") {
    d = diff(st.since, REF);
    key = "발정대기";
    label = t("발정 대기");
    sub = `${t("이유")} D+${d}`;
    heat = d >= 3 && d <= 7;
    cls = "c-wean";
    if (weanEmpty(st.since)) {
      key = "재발공태";
      label = t("공태");
      sub += ` · ${t("교배 못 함")}`;
      cls = "c-ret";
    }
  } else if (st.stage === "교배") {
    d = diff(st.mate, REF);
    key = "확인전";
    label = t("교배 · 확정 전");
    sub = `${t("교배")} D+${d}`;
    heat = d >= 18 && d <= 24;
    cls = "c-mate";
  } else if (st.stage === "임신") {
    d = diff(st.mate, REF);
    const left = CFG.gest - d;
    if (left <= CFG.farrowIn) {
      key = "분만임박";
      label = t("분만 임박");
      sub =
        left > 0
          ? `${t("분만")} D−${left}`
          : left === 0
            ? t("오늘 분만 예정")
            : `${t("분만")} +${-left}${t("일 지남")}`;
      cls = "c-due";
    } else {
      key = "임신";
      label = t("임신");
      sub = `${t("임신")} ${d}${t("일")}`;
      cls = "c-preg";
    }
  } else if (st.stage === "포유") {
    d = diff(st.farrow, REF);
    key = "포유";
    const nu = !!s.nurse && (s.nurse.since || "") >= st.farrow; // 이번 산차에 지정한 대리모만(43 nurseNow 와 같은 셈)
    label = t(nu ? "대리모" : "포유");
    sub = nu
      ? `${t("대리모")} ${diff(s.nurse.since, REF)}${t("일")}`
      : `${t("포유")} ${d}${t("일")} · ${t("실산")} ${st.live}${st.foster ? ` (${t("양자")} ${st.foster > 0 ? "+" : ""}${st.foster})` : ""}`;
    cls = "c-lac";
    if (s.weanHold && s.weanHold.until >= REF) sub += ` · ${t("이유 보류")} ~${kDate(s.weanHold.until)}`;
  } else {
    d = diff(st.since, REF);
    key = "재발공태";
    label = t(st.lastResult || "재발");
    sub = `${t(st.lastResult)} D+${d} · ${t("재교배 대기")}`;
    heat = true;
    cls = "c-ret";
  }
  return { ...st, parity, gilt, key, label, sub, cls, heat, d, plan: s.cullPlan };
}
function summary(r) {
  const d = r.data;
  switch (r.type) {
    case "동기화":
      return `${t("발정동기화 시작")} · ${(d.sows || []).length}${t("두")} · ${d.ml}mL · ${d.at}`;
    case "레규급여":
      return `${t("레규메이트 급여")} ${d.day}${t("일째")} · ${d.n}${t("두")} · ${d.ml}mL · ${d.time}${d.off ? " ⚠" : ""}`;
    case "폐사":
      return `${t(d.barn)} ${d.pen ? `${d.pen}${t(isPenBarn(d.barn) ? "방" : "번 칸")} ` : ""}${t(d.stage)} ${t("폐사")} ${d.n}${t("두")} · ${t(d.cause)}${d.sow ? ` · ${d.sow}${d.stage === "모돈" ? "" : t("의 복")}` : ""}${headLedger().who[r.id] ? ` → ${bLbl(headLedger().who[r.id])}` : ""}`;
    case "교배":
      return `${d.sow} ${t("교배")} (${t(d.round)})${d.semen ? " · " + tn(d.semen) : ""}`;
    case "임신확인":
      return `${d.sow} ${t(d.result)}`;
    case "분만":
      return `${d.sow} ${t("분만")} · ${t("실산")} ${d.live} / ${t("사산")} ${d.still || 0} / ${t("미라")} ${d.mum || 0}${d.ease && d.ease !== "정상" ? ` · ${t(d.ease)}` : ""}${d.oxy === "씀" ? ` · ${t("옥시토신")}` : ""}${d.start ? ` · ${d.start}` : ""}`;
    case "이유":
      return `${d.sow} ${t("이유")} ${d.n}${t("두")}${d.days != null ? ` · ${d.days}${t("일")}` : ""}`;
    case "백신":
      return `${d.sow} ${t(d.kind)} · ${tn(d.name)}${d.memo ? ` · ${d.memo}` : ""}`;
    case "양자":
      return `${t("양자")} ${d.sow} → ${d.to} ${d.n}${t("두")}`;
    case "실사":
      return `${t("재고두수 실사")} · ${t(d.barn)} ${d.n}${t("두")} (${t("장부")} ${d.est})`;
    case "이동":
      return d.sow ? `${d.sow} ${t(d.from)} → ${t(d.to)}` : `${t(d.from)} → ${t(d.to)} ${d.n}${t("두")}`;
    case "출하":
      return `${t(d.barn)} ${t("출하")} ${d.n}${t("두")} · ${d.kg}kg · ${d.dest}`;
    case "사료":
      return `${tn(d.kind)} ${t(d.mode)} ${Number(d.kg).toLocaleString()}kg`;
    case "약품":
      return `${t(d.kind)} · ${t(d.barn)} · ${tn(d.name)}${d.qty ? ` ${d.qty}${(state.items.find(i => i.name === d.name) || {}).unit || ""}` : ""}${d.withdraw ? ` · ~${kDate(d.withdraw)}` : ""}`;
    case "특이사항":
      return [t(d.barn), d.kind && t(d.kind), d.text].filter(Boolean).join(" · ");
    case "급여":
      return `${t(d.barn)} · ${d.stall === "모든 칸" ? t(d.stall) : t("칸 번호") + " " + d.stall} · ${d.bags}${t("포")} ${t("급여")}`;
    case "출입":
      return `${t("출입")} · ${t(d.who)}${d.car ? ` · ${d.car}` : ""} · ${t(d.dis)}${d.memo ? ` · ${d.memo}` : ""}`;
    case "소독":
      return `${t("소독")} · ${t(d.barn)} · ${t(d.how)}${d.prod ? ` · ${t(d.prod)}` : ""}${d.memo ? ` · ${d.memo}` : ""}`;
    case "분뇨":
      return `${t("분뇨 처리")} · ${t(d.how)} ${d.ton}${t("톤")}${d.to ? ` · ${d.to}` : ""}${d.memo ? ` · ${d.memo}` : ""}`;
    case "도입":
      return `${t("후보돈")} ${d.sow} · ${d.breed} · ${d.age}${t("일")}`;
    case "조치":
      return `[${t(d.task)}] ${tn(d.target)} ✓${d.memo ? ` · ${d.memo}` : ""}`;
    case "도태":
      return `${d.sow} ${t("도태됨")} · ${d.reason}`;
    case "BCS":
      return `${d.sow} BCS ${d.score} (${t(d.when)})${d.memo ? ` · ${d.memo}` : ""}`;
    case "돈군백신":
      if (d.pens)
        return `${t(d.barn)} ${d.pens.join("·")}${t("방")} ${tn(d.vax)}${d.batch ? ` · ${bLbl(d.batch)}` : ""}`;
      return `${bLbl(d.batch)} ${tn(d.vax)} ${d.n}${t("두")}${d.lot ? ` · ${d.lot}` : ""}`;
    case "재고": {
      const it = itemById(d.item) || { name: "?", unit: "" };
      return `${tn(it.name)} ${t(d.mode)} ${d.qty}${t(it.unit)}${d.memo ? ` · ${d.memo}` : ""}`;
    }
  }
  return "";
}

/* ================= v0.3 · 폐사 알림 기준 ================= */
function deadPending() {
  const C = state.cfg,
    out = [];
  const recs = recsOf("폐사").filter(r => diff(r.workDate, TODAY) <= 7);
  recs.forEach(r => {
    if (r.data.n >= C.deadOne && !r.data.decision)
      out.push({ r, pending: true, label: `${kDate(r.workDate)} · ${summary(r)}`, sev: "bad" });
  });
  const g = {};
  recs.forEach(r => {
    const k = r.workDate + "|" + r.data.barn;
    (g[k] = g[k] || []).push(r);
  });
  Object.entries(g).forEach(([k, rs]) => {
    const day = dayGroup(k, rs);
    if (day.pending)
      out.push({
        day,
        pending: true,
        label: `${kDate(day.date)} · ${t(day.barn)} ${t("하루 합계")} ${day.total}${t("두")} (${rs.length}${t("건")})`,
        sev: "bad"
      });
  });
  return out;
}
function dayGroup(k, rs) {
  const C = state.cfg,
    [date, ...b] = k.split("|"),
    barn = b.join("|"),
    total = rs.reduce((s, r) => s + r.data.n, 0);
  const bigOpen = rs.some(r => r.data.n >= C.deadOne && !r.data.decision);
  const dd = (state.dayDec || {})[k];
  const covered = Math.max(
    dd ? dd.total : 0,
    rs.filter(r => r.data.n >= C.deadOne && r.data.decision).reduce((s, r) => s + r.data.n, 0)
  );
  return { k, date, barn, total, cnt: rs.length, rs, dd, pending: total >= C.deadDay && !bigOpen && total > covered };
}
