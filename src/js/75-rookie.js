/* ================= 신입 직원용 화면 (대표 요청 2026-12-30) =================
   더보기 › 신입 직원용 화면 = 이 휴대폰만 쉬운 화면으로(localStorage, 동기화 안 함) · 앱을 다시 열어도 그대로
   홈(요일 할 일·날씨·퀘스트·모돈 상태·아침 점검까지 일반 홈과 같이 보임, 대표 2027-01-02)·할 일·모돈·돈군·더보기 모두 보기만 · 오늘 입력은 ROOKIE_Q 만 · 끄기는 대표·팀장 계정만 (go·openInput·renderTabs·vHome·클릭(32)에서 확인)
   홈: 나에게 맡긴 일 → 입력 7종 → 모돈 번호 찾기(보기만) → 오늘 내가 한 일 → 업무 지시 → 다른 할 일 */
const ROOKIE_KEY = KEY + "-rookie",
  ROOKIE_NAV = ["home", "todo", "sows", "batch", "more"],
  ROOKIE_TABS = [
    "home",
    "todo",
    "sows",
    "sow",
    "barnmap",
    "input",
    "morning",
    "feedchk",
    "week",
    "vaxs",
    "tl",
    "batch",
    "more",
    "drug",
    "board",
    "cal",
    "breed"
  ],
  ROOKIE_BLOCK = [
    "bmMove",
    "stallPut",
    "stallNew",
    "gfOv",
    "gfOvClr",
    "bcsSave",
    "bcsList",
    "sowAdd",
    "loc",
    "peOpen",
    "scEdit",
    ...(
      "del delOk cullPlan cullPlanSave cullPlanDel cullDo cullUndo cullUndoOk cullConfirm dfOpen dfSet dfBack vaxAll penSave penVax nurseTog fosOpen fosSave holdOpen holdSave holdOff " +
      "itemHide niOpen niSave memoSave vxSave vxCount vxAdd vxN pvSave pvClear pvMove skN skSave cntN cntSave batchAdd baSave saSave iniStall initGo cmZero decNone decSave photoDel " +
      "reguEmpty reguNew reguSave reguFeed reguStop reguUnstop rgmOpen rgmSave mbAdd mbDel wpNew wpSave wpClear wpSow wpMove wpTo"
    ).split(" ")
  ], // 성적(stats)은 아직 한국어뿐이라 신입 화면에 없음 · 보기는 일반 화면과 같고 입력·수정만 막음(대표 2027-01-02 ‘기능은 살아 있고 입력 수정만 안 되는 느낌’)
  ROOKIE_Q = ["폐사", "이동", "사료", "특이사항"],
  ROOKIE_NO = "신입 직원용 화면에서는 쓸 수 없어요";
let ROOKIE = (() => {
  try {
    return localStorage.getItem(ROOKIE_KEY) === "1";
  } catch (e) {
    return false;
  }
})();
// 막는 버튼은 아예 안 보이게(누르면 막는 것은 32 클릭 한 곳)
document.head.insertAdjacentHTML(
  "beforeend",
  `<style>${[...ROOKIE_BLOCK.map(a => `[data-a="${a}"]`), `[data-a="input"]${ROOKIE_Q.map(q => `:not([data-v="${q}"])`).join("")}`, ...["penvax", "settings", "bcsmap", "gfeed"].map(v => `[data-a="tab"][data-v="${v}"]`)].map(x => "body.rookie " + x).join(",")}{display:none!important}</style>`
);
const rookieNo = () => t(ROOKIE_NO);
// 작업자는 대표가 계정마다 정한 값(state.rk[계정 id] 1·0, 설정 › 계정, 모든 휴대폰에 동기화)이 먼저, 안 정했으면 신입용이 기본 · 대표·팀장은 이 휴대폰 값 (대표 2027-01-01 ‘직원이 직접 켜고 끌 수 있더라’)
let rookieHere = ROOKIE;
function rookieNow() {
  const m = me() || {},
    v = (state.rk || {})[m.id];
  ROOKIE = m.role === "worker" && !IS_SETUP ? v !== 0 : rookieHere;
}
function rookieSet(on) {
  ROOKIE = rookieHere = on;
  try {
    on ? localStorage.setItem(ROOKIE_KEY, "1") : localStorage.removeItem(ROOKIE_KEY);
  } catch (e) {}
}
function vRookieHome() {
  const m = me() || {},
    all = sortTodos(buildTodos().filter(x => x.k !== "am")),
    isMine = x => x.k === "handover" || assignOf(TODAY, x.k) === m.name, // 업무 지시는 늘 위에
    mine = all.filter(isMine),
    rest = all.filter(x => !isMine(x)),
    q = ui.rkQ || "",
    found = q ? activeSows().filter(s => s.id.replace(/\D/g, "").includes(q.replace(/\D/g, ""))) : [],
    myRecs = state.records
      .filter(r => r.workDate === TODAY && r.user === state.user)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  let h = `<div class="rk-hi"><span>🔰</span><b>${m.role === "worker" ? esc(pTitle(m)) : t("신입 직원용 화면")}</b><button type="button" class="rk-off" data-a="rookieOff">${t("끄기")}</button></div>`;
  h += dayCard() + wxHome() + questGauge(buildTodos()) + sowStatusRow();
  h += `<div class="sec-t">${t("아침 점검")}</div>` + amHomeCard() + amBarnRow();
  h += `<div class="sec-t">${t("나에게 맡긴 일")}</div>`;
  h += mine.length ? mine.map(todoBtn).join("") : `<div class="empty">${t("오늘 나에게 맡긴 일이 없습니다.")}</div>`;
  h += `<div class="sec-t">${t("즐겨찾기")}</div><div class="qgrid">${ROOKIE_Q.filter(
    q => QUICK.includes(q) && !(state.labels.hide || {})[q]
  )
    .map(quickBtn)
    .join("")}</div>`;
  h += `<button class="act" type="button" data-a="tab" data-v="barnmap" style="width:100%;padding:12px;margin-top:8px">🗺 ${t("돈사 배치도 보기")}</button>`;
  h += `<button class="act" type="button" data-a="tab" data-v="vaxs" style="width:100%;padding:12px;margin-top:8px">💉 ${t("백신 병 보기")}</button>`;
  h += `<button class="act" type="button" data-a="tab" data-v="tl" style="width:100%;padding:12px;margin-top:8px">📒 ${t("모든 기록 보기")}</button>`; // 보기만(삭제·수정 없음, vTimeline 30)
  h += `<div class="sec-t">${t("모돈 번호 찾기")}</div><div class="panel"><div class="row2"><input type="text" id="rkQ" inputmode="numeric" value="${esc(q)}" placeholder="${t("번호 (예: 6-001 또는 001)")}" aria-label="${t("모돈 번호 찾기")}"><button class="act pri" type="button" data-a="rkFind" style="white-space:nowrap">${t("찾기")}</button></div>`;
  if (q)
    h += found.length
      ? found
          .slice(0, 6)
          .map(s => {
            const i = statusOf(s);
            return `<div class="setrow" data-a="sowd" data-v="${esc(s.id)}" style="cursor:pointer"><span><b>${esc(s.id)}</b> · ${esc(t(s.loc))}${s.stall ? ` ${esc(s.stall)}${t("번")}` : ""}</span><span style="text-align:right"><b>${esc(sowNextTxt(s, i)[0])}</b>${sowDid(s, i)}</span></div>`;
          })
          .join("")
      : `<div class="empty">${t("찾는 모돈이 없습니다.")}</div>`;
  h += `</div>`;
  h += `<div class="sec-t">${t("오늘 내가 한 일")}</div>`;
  h += myRecs.length
    ? `<div class="panel">${myRecs
        .map(
          r =>
            `<div class="setrow"><span>${icon(r.type, 1)} ${esc(summary(r))} <small class="sow-meta">${kTime(r.createdAt)}</small></span>${ROOKIE_Q.includes(r.type) && EDITABLE(r.type) && can("edit", r) ? `<button class="sbtn" type="button" data-a="editRec" data-v="${r.id}">${t("수정")}</button>` : ""}</div>`
        )
        .join("")}</div>`
    : `<div class="empty">${t("오늘 입력한 기록이 없습니다.")}</div>`;
  h += `<div class="sec-t">${t("업무 지시")}</div>` + hoBox();
  h += `<div class="sec-t">${t("다른 할 일")} <button type="button" data-a="tab" data-v="todo">${t("전체 보기")} ›</button></div>`;
  h += rest.length ? rest.slice(0, 6).map(todoBtn).join("") : `<div class="empty">${t("오늘 할 일이 없습니다.")}</div>`;
  return h;
}
Object.assign(A, {
  accRk: (v, el) => {
    if (!can("admin")) return;
    (state.rk = state.rk || {})[v] = +el.dataset.k;
    save();
    render();
  },
  tlMore: () => {
    ui.tlN = (ui.tlN || 100) + 100;
    keepScroll(render);
  },
  rkFind: () => {
    ui.rkQ = ($("#rkQ") || {}).value || "";
    render();
  },
  rookieOn: () => {
    if (!confirm(t("신입 직원용 화면을 켤까요? 끄려면 대표님 비밀번호가 필요합니다."))) return;
    const m = me();
    if (m.role === "worker") {
      (state.rk = state.rk || {})[m.id] = 1;
      save();
    } else rookieSet(true);
    go("home");
  },
  // 끄기 = 대표 비밀번호(대표 2027-01-01). 3번 틀리면 이 휴대폰은 10분 쉼(서버 5번 잠금으로 대표 계정이 막히지 않게)
  rookieOff: () => {
    ui.offPin = "";
    ui.offMsg = "";
    offDraw();
  },
  offKey: v => {
    const a = offBoss(),
      need = a.pinLen || (a.pin || "").length || 4;
    if (ui.offBusy) return;
    if (offWait()) {
      ui.offMsg = `${offWait()}${t("분 뒤 다시")}`;
      return offDraw();
    }
    ui.offMsg = "";
    ui.offPin = v === "del" ? ui.offPin.slice(0, -1) : ui.offPin + v;
    offDraw();
    if (ui.offPin.length >= need) offCheck(a, ui.offPin);
  }
});
const offBoss = () => state.accounts.find(a => a.role === "admin" && a.active !== false) || {},
  OFF_KEY = ENV === "prod" ? "farm-off-try" : "farm-test-off-try";
function offTry(v) {
  try {
    if (v) localStorage.setItem(OFF_KEY, JSON.stringify(v));
    return JSON.parse(localStorage.getItem(OFF_KEY)) || { n: 0, until: 0 };
  } catch (e) {
    return { n: 0, until: 0 };
  }
}
const offWait = () => Math.max(0, Math.ceil((offTry().until - Date.now()) / 60000));
function offDraw() {
  const n = (ui.offPin || "").length,
    a = offBoss(),
    key = (v, l) => `<button type="button" data-a="offKey" data-v="${v}">${l}</button>`;
  $("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="${t("신입 화면 끄기")}"><div class="sh-hd"><h2>${t("신입 화면 끄기")}</h2><button class="x" type="button" data-a="close" aria-label="${t("닫기")}">${t("닫기")}</button></div><div class="sh-bd" style="text-align:center">
    <div style="font-weight:700;margin:4px 0 10px">${t("대표님 비밀번호를 넣어 주세요")}</div><div class="pindots">${Array.from({ length: a.pinLen || (a.pin || "").length || 4 }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>
    <div style="min-height:26px;color:var(--red);font-weight:700">${ui.offMsg || ""}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => key(k, k)).join("")}<span></span>${key(0, 0)}${key("del", "⌫")}</div></div></div></div>`;
}
async function offCheck(a, pin) {
  let r;
  ui.offBusy = true;
  try {
    if (!SY.url) r = { ok: pin === a.pin, err: "pin" };
    else {
      const ph = pinHash(a.id, pin);
      r = SY.ph[a.id] === ph ? { ok: true } : await syCall({ a: "login", acc: a.id, ph, farm: syFarm() });
    }
  } catch (e) {
    r = { err: "net" };
  }
  ui.offBusy = false;
  ui.offPin = "";
  if (r.ok) {
    offTry({ n: 0, until: 0 });
    const m = me();
    if (m.role === "worker") {
      (state.rk = state.rk || {})[m.id] = 0;
      save();
    } else rookieSet(false);
    closeSheet();
    go("home");
    return toast(t("신입 화면을 껐습니다"));
  }
  if (r.err === "pin") {
    const n = offTry().n + 1;
    offTry(n >= 3 ? { n: 0, until: Date.now() + 600000 } : { n, until: 0 });
  }
  ui.offMsg =
    r.err === "net"
      ? t("인터넷이 필요합니다")
      : offWait()
        ? `${t("3번 틀렸습니다")} · ${offWait()}${t("분 뒤 다시")}`
        : r.err === "locked"
          ? `${r.min}${t("분 뒤 다시")}`
          : t("비밀번호가 맞지 않습니다");
  offDraw();
}
