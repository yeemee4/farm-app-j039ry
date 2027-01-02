/* ================= 라우팅 ================= */
const NAV = [
  ["home", "홈"],
  ["todo", "할 일"],
  ["sows", "모돈"],
  ["batch", "돈군"],
  ["week", "요일표"],
  ["drug", "약품·재고"],
  ["stats", "성적"],
  ["board", "현황판"],
  ["tl", "타임라인"],
  ["settings", "설정"]
];
const MNAV = ["home", "todo", "sows", "batch", "more"];
const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  todo: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  sows: '<circle cx="12" cy="12" r="8"/><circle cx="10" cy="12" r="1"/><circle cx="14" cy="12" r="1"/>',
  batch: '<circle cx="7" cy="9" r="3"/><circle cx="17" cy="9" r="3"/><circle cx="12" cy="16" r="3"/>',
  drug: '<rect x="4" y="9" width="16" height="7" rx="3.5"/><path d="M12 9v7"/>',
  week: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  stats: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  board: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  tl: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  close: '<path d="M5 12l4 4 10-10"/><rect x="2" y="2" width="20" height="20" rx="4"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'
};
let tab = "home",
  ui = {
    st: {
      mode: "월",
      ym: TODAY.slice(0, 7),
      yq: `${TODAY.slice(0, 4)}-${Math.ceil(+TODAY.slice(5, 7) / 3)}`,
      yr: "rolling",
      cmp: "prev",
      from: addDays(TODAY, -27),
      to: TODAY,
      metric: "live",
      yy: +TODAY.slice(0, 4)
    },
    sowRf: "전체",
    prev: "home",
    tlFilter: "전체",
    sf: "전체",
    sowQ: "",
    statsDays: 28,
    closeDay: TODAY,
    delId: null,
    memo: {},
    in: null,
    dec: null,
    cull: null
  };
// 아래 탭 ‘할 일’ 숫자: 할 일 전체 계산이 화면 그리기의 대부분(느린 휴대폰 약 0.1초)이라
// 저장·날짜·분·사람이 바뀔 때만 다시 셈 — 입력 화면 + − 한 번 누를 때마다 다시 세던 것(밤 점검 2026-12-01)
let NAVB = null;
function navBadge(k) {
  if (k === "todo") {
    const key = [
      SAVE_N,
      state.records.length,
      state.sows.length,
      Object.keys(state.todoLog || {}).length,
      (state.tasks || []).length,
      TODAY,
      REF,
      ME,
      EXCL,
      nowHM()
    ].join("|");
    if (NAVB && NAVB.key === key) return NAVB.v;
    // 묶음 단위(bLeft·82)로 셈, 정체 모돈은 1칸 — 예전엔 82 가 이 함수를 덮어써서 바꿨음(2026-12-01 이리로 옮김)
    NAVB = {
      key,
      v: memo("todos", buildTodos).reduce((s, x) => s + bLeft(x), 0) + (stalls().length ? 1 : 0) + recLeft()
    }; // 할 일 계산은 한 화면에 한 번(배치도 bmIssues 와 나눠 씀)
    return NAVB.v;
  }
  return 0;
}
function go(t) {
  if (IS_SETUP && !SETUP_OK.includes(t)) t = "setup";
  if (ROOKIE && !ROOKIE_TABS.includes(t)) return toast(rookieNo());
  tab = t;
  if (t !== "feedchk") ui.fcIn = ui.fcPlan = null; // 사료 점검 안 화면(입고·주문 계획)은 나가면 닫힘
  if (t !== "week") ui.wkEdit = false;
  ui.delId = null;
  ui.dec = null;
  if (t === "todo") ui.closeDay = TODAY;
  render();
  window.scrollTo(0, 0);
}

/* ================= 홈 ================= */
function statusCounts() {
  const c = {};
  activeSows().forEach(s => {
    const i = statusOf(s);
    c[i.key] = (c[i.key] || 0) + 1;
    if (i.gilt && i.key !== "후보") c["후보"] = (c["후보"] || 0) + 1;
    if (i.heat) c.heat = (c.heat || 0) + 1;
  });
  return c;
}
let ctx = null;
const reopen = () => {
  if (ctx && ctx.k === "todo") openTodo(ctx.v);
  else if (ctx && ctx.k === "sow") openSowDetail(ctx.v);
};
function closeSheet() {
  ctx = null;
  ui.cull = null;
  ui.tdOrd = null;
  pcMark("");
  $("#sheetRoot").innerHTML = "";
}
function keepScroll(fn) {
  const el = $(".sh-bd"),
    y = el ? el.scrollTop : 0,
    wy = window.scrollY;
  fn();
  const n = $(".sh-bd");
  if (n) n.scrollTop = y;
  window.scrollTo(0, wy);
}
let tdLast = 0;
function toggleTodo(el) {
  // 급하게 두 번 누른 것은 한 번으로
  if (Date.now() - tdLast < 600) {
    el.checked = !el.checked;
    return;
  }
  tdLast = Date.now();
  const key = el.dataset.tdk;
  state.todoLog = state.todoLog || {};
  const m = [...document.querySelectorAll("[data-tdm]")].find(e => e.dataset.tdm === key);
  const memo = (m ? m.value : "").trim();
  if (el.checked) {
    const id = newId(),
      now = new Date().toISOString();
    state.records.push({
      id,
      type: "조치",
      workDate: TODAY,
      createdAt: now,
      user: state.user,
      uid: ME,
      data: {
        task: el.dataset.tdt,
        target: el.dataset.tdtarget,
        memo,
        ...(el.dataset.tdsow ? { sow: el.dataset.tdsow } : {})
      }
    });
    state.todoLog[key] = { memo, user: state.user, uid: ME, at: now, rec: id };
    delete ui.memo[key];
    toast(t("조치 완료로 기록했습니다"));
  } else {
    const log = state.todoLog[key];
    if (log && !can("edit", log)) {
      el.checked = true;
      return toast(actNo("edit"));
    }
    if (log) {
      // 두 휴대폰이 같은 때 체크하면 조치 기록이 둘 생김(체크는 하나로 합쳐짐) → 풀 때 같은 날·같은 할 일 조치 기록을 모두 지움 (밤 점검 2026-12-28)
      const lr = state.records.find(r => r.id === log.rec),
        day = lr ? lr.workDate : localDateOf(log.at),
        same = r =>
          r.type === "조치" &&
          r.workDate === day &&
          r.data.task === el.dataset.tdt &&
          r.data.target === el.dataset.tdtarget;
      state.records = state.records.filter(r => r.id !== log.rec && !same(r));
      ui.memo[key] = log.memo;
    }
    delete state.todoLog[key];
  }
  save();
  keepScroll(() => {
    render();
    reopen();
  });
}

/* ================= 모돈 ================= */
function moveSow(id, to) {
  const s = state.sows.find(x => x.id === id);
  if (!s || s.loc === to) return;
  addRecord("이동", TODAY, { sow: id, from: s.loc, to });
  s.loc = to;
  delete s.stall; // 칸 번호는 돈사마다 따로 — 옮긴 돈사에서 다시 고름(배치도 옮기기는 바로 새 칸을 넣음)
  save();
  toast(tf("{id}번 모돈 {to}로 이동 기록", { id, to: t(to) }));
}
function addRecord(type, workDate, data) {
  const rec = { id: newId(), type, workDate, createdAt: new Date().toISOString(), user: state.user, uid: ME, data };
  state.records.push(rec);
  if (state.zero[workDate]) delete state.zero[workDate][type];
  save();
  return rec;
}

/* ================= 입력 페이지 ================= */
function defaults(type) {
  const d = {};
  FORMS[type].f.forEach(f => {
    if (f.def !== undefined) d[f.k] = typeof f.def === "function" ? f.def() : f.def;
  });
  return d;
}
// 입력 화면에서 적던 것: 저장 안 하고 나가면 묻기(말없이 사라지던 것 · 2027-01-01)
const inSnap = () => JSON.stringify([ui.in.fv, ui.in.sel]);
const inMark = () => (ui.inSnap = ui.in ? inSnap() : "");
const inLeave = () => !ui.in || inSnap() === ui.inSnap || confirm(t("아직 저장하지 않았어요. 그냥 나갈까요?"));
function openInput(type, opt = {}) {
  if (ROOKIE && !ROOKIE_Q.includes(type)) return toast(rookieNo());
  if (type === "돈군백신" && !opt.edit) return A.pvOpen("", opt); // 방별 백신 화면(48c)
  if (type === "재고" && !opt.edit) return openStock(opt); // 재고 입출고 표(48d)
  if (type === "사료" && !opt.edit) return openFeed(opt.fv); // 잔량 점검·입고(47d·47h)
  ui.prev = tab === "input" ? ui.prev : tab;
  closeSheet();
  ui.in = {
    type,
    date: opt.date || TODAY,
    sel: opt.sow ? [opt.sow] : [],
    fv: defaults(type),
    editId: null,
    warn: null,
    err: null,
    q: "",
    all: false,
    flash: []
  };
  ui.dec = opt.dec ? { id: opt.dec, acts: null, when: "오늘 중", who: state.user, memo: "" } : null;
  const I0 = ui.in;
  if (opt.batch) I0.fv.batch = opt.batch;
  if (opt.vax) I0.fv.vax = opt.vax;
  if (opt.item) I0.fv.item = opt.item;
  if (opt.vname) I0.fv.name = opt.vname;
  if (opt.round) I0.fv.round = opt.round;
  if (opt.fv) Object.assign(I0.fv, opt.fv);
  // 모돈을 정해 열 때(모돈 상세·할 일 ‘이유 입력’)도 고를 때와 같이 이유두수 기본값 = 지금 키우는 수(실산 ± 양자 − 포유 중 폐사) (밤 점검 2026-12-30)
  if (type === "이유" && opt.sow && !(opt.fv && opt.fv.n != null)) {
    const g = weanGuess(opt.sow);
    if (g != null) I0.fv.n = g;
  }
  if (type === "돈군백신") bvDefault();
  if (type === "약품" && !I0.fv.name) {
    I0.fv.name = itemNames(I0.fv.kind)[0] || "";
    const it = state.items.find(x => x.name === I0.fv.name);
    if (it && it.withdraw) I0.fv.withdraw = addDays(I0.date, it.withdraw);
  }
  inMark();
  tab = "input";
  render();
  window.scrollTo(0, 0);
  if (opt.dec) {
    const el = document.getElementById("r-" + opt.dec);
    if (el) el.scrollIntoView({ block: "center" });
  }
}
function candidates() {
  const I = ui.in,
    F = FORMS[I.type];
  if (!F.sow) return [];
  const today = state.records.filter(r => r.type === I.type && r.workDate === I.date && r.data.sow);
  const doneIds = new Set(today.map(r => r.data.sow));
  const list = [];
  state.sows.forEach(s => {
    if (culledRec(s.id)) return;
    EXCL = null;
    const i = statusOf(s);
    const inTarget = doneIds.has(s.id) ? true : F.sow.filter(i, I.date);
    const q = I.q.trim().toLowerCase();
    const m = q ? sowMatch(s.id, q) : 1,
      exact = q && m === 0;
    const show = q ? m !== null : I.all || inTarget || I.sel.includes(s.id);
    if (show) list.push({ s, i, done: doneIds.has(s.id), target: inTarget, exact });
  });
  const pr = x => (x.exact ? -1 : x.done ? 2 : x.target ? 0 : 1);
  list.sort((a, b) => pr(a) - pr(b) || b.i.d - a.i.d || a.s.id.localeCompare(b.s.id));
  const targetN = state.sows.filter(
    s => !culledRec(s.id) && (doneIds.has(s.id) || F.sow.filter(statusOf(s), I.date))
  ).length;
  return { list, targetN, doneN: doneIds.size };
}
function doSave(force) {
  const I = ui.in,
    F = FORMS[I.type];
  I.err = null;
  const wasEdit = !!I.editId,
    d = { ...I.fv };
  F.f.forEach(f => {
    if (f.t === "step") d[f.k] = Number(d[f.k]) || 0;
    if (f.t === "text") d[f.k] = String(d[f.k] || "").trim();
  });
  if (F.err) {
    const e = F.err(d);
    if (e && !I.editId) {
      I.err = e;
      render();
      return;
    }
  }
  const sows = F.sow ? I.sel : [null];
  EXCL = I.editId;
  if (!force && F.warn) {
    const ws = sows.map(s => F.warn(d, I.date, s)).filter(Boolean);
    if (ws.length) {
      I.warn = ws;
      EXCL = null;
      render();
      return;
    }
  }
  const ids = [];
  let msg = "";
  sows.forEach(s => {
    const dd = { ...d };
    if (F.pre) F.pre(dd, I.date, s);
    const data = {};
    F.f.forEach(f => {
      if (f.t !== "calc" && dd[f.k] !== undefined && dd[f.k] !== "") data[f.k] = dd[f.k];
    });
    if (I.type === "이유") data.days = dd.days;
    if (dd.dysAuto) data.dysAuto = true; // 분만: 사산 많아 자동으로 붙인 난산 표시(고쳐서 사산이 줄면 거두려고 남김)
    if (dd.prod) data.prod = dd.prod;
    if (dd.bk) data.bk = dd.bk; // 폐사: 그 방의 돈군(22)
    if (s) data.sow = s;
    if (I.type === "도입") {
      data.sow = data.sowid;
      delete data.sowid;
    }
    if (I.editId) {
      const r = state.records.find(x => x.id === I.editId);
      if (r) {
        if (r.data.decision) data.decision = r.data.decision;
        r.workDate = I.date;
        r.data = data;
        r.edited = true;
        r.editedAt = new Date().toISOString();
        r.editedBy = state.user;
        ids.push(r.id);
      }
    } else {
      if (I.type === "임신확인" && data.result === "임신") {
        const sw = state.sows.find(x => x.id === s);
        if (sw && sw.gilt && !sowState(s).pregEver) msg += ` · ${s} 모돈 편입`;
      }
      const rec = addRecord(I.type, I.date, data);
      ids.push(rec.id);
      if (I.type === "도입")
        state.sows.push({
          id: data.sow,
          baseParity: 0,
          loc: SOW_LOCS[0],
          by: ME,
          gilt: true,
          breed: data.breed,
          intro: I.date
        });
    }
  });
  const nMain = ids.length; // 알림 ‘○두’ = 이 입력의 기록 수(이유 때 함께 만드는 이동 기록은 빼고 · 밤 점검 2026-11-29: ‘이유 3두’로 보이던 것)
  if (I.type === "이유" && !I.editId) {
    let tot = 0;
    sows.forEach(s => {
      tot += +d.n || 0;
    });
    if (d._to && d._to !== "그대로" && tot) {
      const r = addRecord("이동", I.date, { from: "분만사", to: d._to, n: tot });
      ids.push(r.id);
      msg += ` · ${t("자돈")} ${tot}${t("두")} → ${t(d._to)}`;
    }
    if (d._loc && d._loc !== "그대로")
      sows.forEach(s => {
        const sw = state.sows.find(x => x.id === s);
        if (sw && sw.loc !== d._loc) {
          const r = addRecord("이동", I.date, { sow: s, from: sw.loc, to: d._loc });
          ids.push(r.id);
          ui.undoLoc = ui.undoLoc || {};
          ui.undoLoc[s] = sw.loc;
          (ui.undoStall = ui.undoStall || {})[s] = sw.stall;
          sw.loc = d._loc;
          delete sw.stall; // 이유 → 교배사 등: 전 돈사 칸 번호를 들고 가면 새 돈사의 같은 번호 칸에 두 마리로 보임
        }
      });
    if (d._loc && d._loc !== "그대로") msg += ` · ${t("모돈")} → ${t(d._loc)}`;
  }
  EXCL = null;
  save();
  const n = nMain;
  let m = I.editId ? t("수정했습니다") : `${L(I.type)} ${n > 1 ? n + t("두") + " " : ""}${t("저장했습니다")}`;
  if (!I.editId && I.type === "교배")
    m += ` · ${t("재발 확인")} ${kDate(addDays(I.date, 21))}, ${t("분만 예정")} ${kDate(addDays(I.date, CFG.gest))}`;
  if (I.date < TODAY) m += ` (${t("지연 입력")})`;
  m += msg;
  I.flash = ids;
  I.warn = null;
  if (F.sow) {
    I.sel = [];
  }
  if (I.editId) {
    I.editId = null;
    I.fv = defaults(I.type);
  } else {
    // 연속 입력: 선택값은 유지, 숫자는 기본값으로
    F.f.forEach(f => {
      if (f.t === "step" && !["kg"].includes(f.k)) I.fv[f.k] = f.def;
      if ((f.t === "text" || f.t === "textarea" || f.t === "date") && f.k !== "kind") I.fv[f.k] = "";
    });
    if (I.type === "폐사") {
      ui.dec = null;
      I.dk = 0; // 저장하면 칸·방 고르기로(62b)
      Object.assign(I.fv, { pen: "", sow: "", photo: "", cause: "원인불명", stage: FARM.stageOf[I.fv.barn] || "모돈" });
    }
  }
  inMark();
  render();
  if (I.editId) toast(m);
  else undoToast(m, ids);
  const el = document.getElementById("r-" + ids[0]);
  if (I.type === "폐사" && !wasEdit) window.scrollTo(0, 0);
  else if (el && window.innerWidth < 720) el.scrollIntoView({ block: "center", behavior: "smooth" });
  setTimeout(() => {
    if (ui.in) {
      ui.in.flash = [];
      document.querySelectorAll(".srow.flash").forEach(e => e.classList.remove("flash"));
    }
  }, 4000);
}

/* ================= 돈군 ================= */
/* ================= 준비 중 화면 ================= */
function soon(title, stage, lines) {
  return `<div class="pagehd"><h2>${title}</h2><span class="soon">${stage}에서 제작</span></div><div class="card"><h3>이 화면에 들어갈 내용</h3><ul style="margin:0;padding-left:18px;display:grid;gap:4px;font-size:14px">${lines.map(l => `<li>${l}</li>`).join("")}</ul></div>`;
}
function vMore() {
  const items = [
    ["drug", "약품·재고", "입고·사용·부족 · 백신 · 사료", ""],
    ["week", "요일표", "요일별 할 일 · 백신 주기(매주·격주)", ""],
    ["stats", "성적", "기간별 성적과 차트", ""],
    ["board", "현황판 (TV)", "내일 할 일 · 담당 · 회의 메모", ""],
    ["tl", "타임라인", "모든 기록을 시간순으로", ""],
    ["settings", "설정", "언어, 가이드, 계정·목록·기준(대표)", ""]
  ].filter(x => !ROOKIE || ROOKIE_TABS.includes(x[0]));
  const rookie = ROOKIE
    ? ""
    : `<button class="mitem" type="button" data-a="rookieOn"><span class="ic" style="background:var(--accent-soft);color:var(--accent)">🔰</span><span><b>${t("신입 직원용 화면")}</b><small>${t("꼭 필요한 기능만 보이는 쉬운 화면")}</small></span><span>›</span></button>`;
  return `<div class="pagehd"><h2>${t("더보기")}</h2></div><div class="more">${items.map(([k, ti, d, s]) => `<button class="mitem" type="button" data-a="tab" data-v="${k}"><span class="ic" style="background:var(--accent-soft);color:var(--accent)"><svg viewBox="0 0 24 24" style="width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round">${ICONS[k]}</svg></span><span><b>${esc(navLabel(k))}</b><small>${t(d)}</small></span>${s ? `<span class="soon">${s}</span>` : "<span>›</span>"}</button>`).join("")}${rookie}</div>`;
}

/* ================= 설정 ================= */
/* ================= 타임라인 · 성적 · 마감 ================= */
function vTimeline() {
  const F = ["전체", ...Object.keys(TYPES)];
  const N = ui.tlN || 100;
  let h = `<div class="pagehd">${ROOKIE ? `<button class="back" type="button" data-a="tab" data-v="home">‹ ${t("홈")}</button>` : ""}<h2>${t(ROOKIE ? "모든 기록" : "타임라인")}</h2></div><div class="chips">${F.map(f => `<button type="button" class="chip ${ui.tlFilter === f ? "on" : ""}" data-a="tlf" data-v="${f}">${f === "전체" ? t(f) : L(f)}</button>`).join("")}</div>`;
  const all = state.records
    .filter(r => (ui.tlFilter === "전체" || r.type === ui.tlFilter) && !(r.data && r.data.init))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = all.slice(0, N);
  let last = "";
  list.forEach(r => {
    const day = localDateOf(r.createdAt);
    if (day !== last) {
      h += `<div class="tl-day">${day === TODAY ? t("오늘") + " · " : ""}${kDate(day)}</div>`;
      last = day;
    }
    const late = r.workDate < day;
    h += `<div class="ev">${icon(r.type)}<div style="min-width:0"><div class="meta"><span>${esc(pName(r.user))} · ${kTime(r.createdAt)}</span>${late ? `<span class="tag late">${t("지연 입력 · 작업일")} ${kDate(r.workDate)}</span>` : ""}${r.edited ? `<span class="tag zero">${t("수정됨")}</span>` : ""}${r.data && r.data.sow ? `<button type="button" class="mini-link" data-a="sowd" data-v="${r.data.sow}">${r.data.sow}${LANG === "ko" ? "번" : ""} ${t("보기")}</button>` : ""}</div><div class="txt">${esc(summary(r))}${r.data && r.data.photo ? `<button type="button" class="pthumb" data-a="photoView" data-v="${r.id}" aria-label="${t("사진")}"><img src="${r.data.photo}" alt=""></button>` : ""}</div></div>
      <div class="del">${ROOKIE ? "" : ui.delId === r.id ? `<button class="act bad" type="button" data-a="delOk" data-v="${r.id}">${t("삭제 확정")}</button><button class="act" type="button" data-a="delNo">${t("취소")}</button>` : can("delete", r) ? `<button class="act" type="button" data-a="del" data-v="${r.id}" style="font-size:12px;padding:4px 10px">${t("삭제")}</button>` : ""}</div></div>`;
  });
  if (!list.length) h += `<div class="empty">${t("기록이 없습니다.")}</div>`;
  if (all.length > N)
    h += `<button class="act" type="button" data-a="tlMore" style="width:100%;padding:12px">${t("더 보기")} (${all.length - N})</button>`;
  return (ROOKIE ? "" : oldBar()) + h;
}
/* ================= 토스트 ================= */
let tt;
// 저장이 안 됐으면(storageOK false · 공간 꽉 참) 어떤 알림이든 빨간 경고로 바꿈 — ‘저장했습니다’가 떠도 기록이 사라지던 문제(밤 점검 2026-11-27)
const STORE_FAIL =
  "⚠ 이 휴대폰 저장 공간이 꽉 차서 방금 기록이 저장되지 않았습니다. 앱을 닫지 말고 대표에게 알리세요 (설정 › 데이터 상태)";
function toast(m) {
  const bad = !storageOK;
  $("#toastRoot").innerHTML =
    `<div class="toast${bad ? " bad" : ""}" role="${bad ? "alert" : "status"}">${esc(bad ? t(STORE_FAIL) : m)}</div>`;
  clearTimeout(tt);
  tt = setTimeout(() => ($("#toastRoot").innerHTML = ""), bad ? 8000 : 2400);
}
