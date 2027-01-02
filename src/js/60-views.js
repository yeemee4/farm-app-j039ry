/* ================= v0.3 · 화면 (번역 적용) ================= */
function renderTabs() {
  const cur = tab === "input" ? (ui.prev === "sow" ? "sows" : ui.prev) : tab === "sow" ? "sows" : tab,
    mnav = ROOKIE ? ROOKIE_NAV : MNAV, // 신입 직원용 화면: 홈·할 일·현황판만
    curM = mnav.includes(cur) ? cur : ROOKIE ? "home" : "more";
  const btn = (k, on) => {
    const b = navBadge(k);
    return `<button type="button" data-a="tab" data-v="${k}" class="${on ? "on" : ""}" aria-current="${on ? "page" : "false"}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg>${esc(navLabel(k))}${b ? `<span class="badge">${b}</span>` : ""}</button>`;
  };
  const ok = k => !ROOKIE || ROOKIE_NAV.includes(k);
  $("#tabsM").innerHTML = mnav.map(k => btn(k, curM === k)).join("");
  $("#tabsD").innerHTML =
    `<div class="pc-brand"><svg viewBox="0 0 232 112" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><circle cx="232" cy="112" r="42"/><circle cx="232" cy="112" r="74"/><circle cx="232" cy="112" r="106"/></svg><b>${esc(FARM.name.replace(/농장$/, ""))}</b></div>` +
    NAV.filter(([k]) => ok(k))
      .map(([k]) => btn(k, cur === k))
      .join("");
}
// 화면 그리기 = 그리기 전(BEFORE_RENDER) → drawView → 뒤처리(AFTER_RENDER, 등록한 파일 순서대로). 기능 파일은 render 를 감싸지 말고 여기에 등록
const BEFORE_RENDER = [],
  AFTER_RENDER = [];
let RT = []; // RT = 최근 20번 그리기 시간(설정 '데이터 상태')
function render() {
  document.body.classList.toggle("staff", !!me() && !can("admin")); // 직원: 설정 버튼 숨김(52 BOSS_ACTS)
  rookieNow();
  document.body.classList.toggle("rookie", ROOKIE && !!me()); // 신입 직원용 화면: 입력·수정 버튼 숨김(75 ROOKIE_BLOCK)
  const s = performance.now();
  BEFORE_RENDER.forEach(f => f());
  drawView();
  AFTER_RENDER.forEach(f => {
    try {
      f();
    } catch (e) {}
  });
  RT.push(performance.now() - s);
  if (RT.length > 20) RT.shift();
}
// 한 줄 맞춤: 버튼 이름이 칸에 안 들어가 다음 줄로 넘어가면 글자를 조금씩 줄여 한 줄로(대표 2027-01-02 ‘재고 입출 / 고’)
// 가장 작은 크기(11px)로도 안 되면 두 줄 그대로 둠(긴 외국어)
const FIT_ONE = ".qbtn .qlb,.nav button span,.chip:not(.wrap),.act,.pagehd h2,.pagehd button,.who span";
const FIT_MIN = 11;
function fitOne() {
  const over = [];
  document.querySelectorAll(FIT_ONE).forEach(e => {
    e.style.fontSize = e.style.whiteSpace = "";
    if (e.childElementCount || e.textContent.trim().length > 14 || !e.clientWidth) return;
    const c = getComputedStyle(e),
      lh = parseFloat(c.lineHeight) || parseFloat(c.fontSize) * 1.3;
    if (e.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) > lh * 1.6)
      over.push([e, parseFloat(c.fontSize)]);
  });
  // 글자 폭을 직접 재서 원래 칸 안쪽 폭에 맞춤(nowrap 이 칸을 넓혀도 속지 않게, 양쪽 2px 여유)
  const room = over.map(([e]) => {
      const c = getComputedStyle(e);
      return e.clientWidth - Math.max(4, parseFloat(c.paddingLeft) + parseFloat(c.paddingRight));
    }),
    R = document.createRange();
  over.forEach(([e, f], i) => {
    const wide = () => (R.selectNodeContents(e), R.getBoundingClientRect().width > room[i]);
    e.style.whiteSpace = "nowrap";
    while (wide() && f > FIT_MIN) e.style.fontSize = (f = Math.max(FIT_MIN, f - 0.5)) + "px";
    if (wide()) e.style.fontSize = e.style.whiteSpace = "";
  });
}
AFTER_RENDER.push(() => fitOne());
addEventListener("resize", () => {
  clearTimeout(window.__fot);
  window.__fot = setTimeout(() => fitOne(), 150);
});
function drawView() {
  SIDX = null;
  MEMO = {};
  applyPc();
  const m = me();
  if (!m) {
    document.body.classList.add("login");
    LANG = ui.loginLang || "ko";
    document.documentElement.lang = LANG;
    $("#view").innerHTML = vLogin();
    $("#sheetRoot").innerHTML = "";
    return;
  }
  document.body.classList.remove("login");
  LANG = m.lang || "ko";
  document.documentElement.lang = LANG;
  state.user = m.name;
  syncLists();
  $("#hdDate").textContent = kDate(TODAY) + " · W" + isoWeek(TODAY).w + wxShort();
  $("#hdVer").textContent = APP_VER;
  $("#pcFindBtn").innerHTML =
    `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>${t("모돈번호 검색")}`;
  const h1 = $(".hd h1");
  if (h1 && h1.firstChild && h1.firstChild.nodeType === 3) h1.firstChild.textContent = FARM.name + " "; // 시연 농장 이름도
  $("#whoName").textContent = pTitle(m);
  rookieNow();
  if (ROOKIE && !ROOKIE_TABS.includes(tab)) tab = "home"; // 신입 직원용 화면: 다른 화면으로 새지 않게
  renderTabs();
  const v = $("#view");
  v.className = "v-" + tab;
  const V = {
    home: vHome,
    todo: vTodo,
    sows: vSows,
    batch: vBatch,
    drug: vStockBook,
    stats: vStats,
    board: vDash,
    tl: vTimeline,
    settings: vSettings,
    more: vMore,
    input: vInput,
    sow: vSow,
    morning: vMorning,
    count: vCount,
    vaxs: vVaxStock,
    penvax: vPenVax,
    cal: vCal,
    week: vWeek,
    feedset: vFeedSet,
    feedchk: vFeedCheck,
    gfeed: vGestFeed,
    gestset: vGestSet,
    barnmap: vBarnMap,
    bcsmap: vBcsMap,
    breed: vBreed,
    setup: () => suGuard(vSetup)(),
    suwalk: () => suGuard(vSuWalk)(),
    sureview: () => suGuard(vSuReview)()
  };
  v.innerHTML = V[tab]();
  const dl = $("#feedList");
  if (dl)
    dl.innerHTML = feedNames()
      .map(n => `<option value="${esc(n)}">`)
      .join("");
}
const missCount = day =>
  day < (state.startDate || "") ? 0 : DAILY.filter(t2 => dayStatus(day, t2).s === "miss").length;
// 홈 ‘즐겨찾기’ 입력 버튼 하나 (신입 직원용 화면도 같이 씀)
function quickBtn(q) {
  let cls = "",
    cnt = "";
  if (q === "사료") {
    const left = fcLeft().length;
    return `<button class="qbtn ${left && nowHM() >= feedCheckBy() ? "miss" : ""}${ICON_IMG[q] ? " pic" : " qx"}${left ? "" : " zero"}" type="button" data-a="tab" data-v="feedchk">${icon(q)}<span class="qlb">${esc(t("사료 점검"))}</span><span class="cnt">${left || "✓"}</span></button>`;
  }
  if (DAILY.includes(q)) {
    const s = dayStatus(TODAY, q);
    cls = s.s === "miss" ? "miss" : s.s === "zero" ? "zero" : "";
    cnt = s.s === "ok" ? s.n : s.s === "zero" ? "0" : "";
  } else {
    const n = state.records.filter(r => r.type === q && r.workDate === TODAY).length;
    cnt = n || "";
  }
  return `<button class="qbtn ${cls}${ICON_IMG[q] ? " pic" : " qx"}" type="button" data-a="input" data-v="${q}">${icon(q)}<span class="qlb">${esc(L(q))}</span><span class="cnt">${cnt}</span></button>`;
}
// 모돈 상태 칸 줄(홈 · 신입 직원용 홈이 함께 씀)
function sowStatusRow() {
  const c = statusCounts();
  return (
    `<div class="sec-t">${t("모돈 상태")} <button type="button" data-a="tab" data-v="sows">${t("모돈 보기")} ›</button></div><div class="statusrow">` +
    [
      ["heat", "발정 관찰"],
      ["발정대기", "발정 대기"],
      ["확인전", "확정 전"],
      ["임신", "임신"],
      ["분만임박", "분만 임박"],
      ["포유", "포유"],
      ["재발공태", "재발·공태"],
      ["후보", "후보돈"]
    ]
      .map(
        ([k, l]) =>
          `<button type="button" class="sbox ${k === "heat" && c.heat ? "hot" : ""}" data-a="sowFilter" data-v="${k === "heat" ? "발정관찰" : k}"><small>${t(l)}</small><b>${c[k] || 0}</b></button>`
      )
      .join("") +
    `</div>`
  );
}
function vHome() {
  if (ROOKIE) return vRookieHome();
  const yMiss = missCount(addDays(TODAY, -1));
  let h = "";
  if (!storageOK)
    h += `<div class="banner info"><b>!</b><span>${t("이 휴대폰에 기록이 저장되지 않고 있습니다(저장 공간 꽉 참 또는 개인정보 보호 모드). 앱을 닫지 말고 대표에게 알리세요.")}</span></div>`;
  h += closeBanner();
  if (false)
    h += `<button class="banner" type="button" data-a="goClose" data-v="${addDays(TODAY, -1)}"><b>${t("어제 미입력")} ${yMiss}</b><span>${t("눌러서 입력하거나 ‘없음’으로 마감하세요")} ›</span></button>`;
  if (isPC()) return vHomePc(h + wxHome());
  h += dayCard() + wxHome() + questGauge(buildTodos());
  h += `<div class="homegrid"><div>` + sowStatusRow();
  h += amHomeCard();
  h += `<div class="sec-t">${t("즐겨찾기")}</div><div class="qgrid q4">${QUICK.filter(
    q => !(state.labels.hide || {})[q]
  )
    .map(quickBtn)
    .join("")}</div>`;
  h += `<div class="note">${t("빨간 테두리: 오늘 아직 입력하지 않은 매일 기록 · 파란 0: ‘오늘 없음’으로 확인함")}</div>`;
  h += `</div><div>`;
  const todosA = buildTodos(),
    todos = todosA.filter(x => x.k !== "am"), // 아침 점검은 위 칸에 따로(남은 수에는 셈 = 메뉴 숫자와 같게)
    st = stalls();
  const leftN = todosA.reduce((s, x) => s + (typeof bLeft === "function" ? bLeft(x) : leftOf(x)), 0) + recLeft(); // 일 묶음 수
  h += `<div class="sec-t">${t("오늘 할 일")} <button type="button" data-a="tab" data-v="todo">${t("남은")} ${leftN} · ${t("전체 보기")} ›</button></div>`;
  const todosS = sortTodos(todos);
  h += todosS.length
    ? todosS.slice(0, 6).map(todoBtn).join("")
    : `<div class="empty">${t("오늘 할 일이 없습니다.")}</div>`;
  if (st.length)
    h += `<button class="todo stall" type="button" data-a="tab" data-v="todo"><span class="bar"></span><span><b>${t("장기 무변동 개체")}</b><small>${st
      .slice(0, 5)
      .map(x => x.s.id)
      .join(
        ", "
      )}${st.length > 5 ? " …" : ""}</small></span><span class="n" style="color:var(--red)">${st.length}</span></button>`;
  h += `</div></div><div class="proto">${t("시제품")} ${APP_VER} · ${t("기록은 이 기기에만 저장됩니다")}</div>`;
  return h;
}
function itemShort(it) {
  if (it.rgm || it.rg) return it.label.split(" · ")[0];
  if (it.hz) return tn(it.hz.name);
  if (it.vcnt) return t("백신 재고 실사");
  if (it.mv) return `${bName(it.mv.b.k).replace(" 돈군", "")} → ${t(it.mv.to)}`;
  const x = it.emp
    ? it.emp.name.replace(" 빈", "")
    : it.fdv
      ? tn(it.fdv.f)
      : it.fc2
        ? it.fc2.bin
          ? tn(it.fc2.bin.name.replace(" 빈", ""))
          : tn(it.fc2.k)
        : it.cm
          ? kDate(it.cm.day).replace(/\s*\(.*\)/, "") + " " + L(it.cm.type)
          : it.ho
            ? hoText(it.ho)
            : it.am
              ? t(it.am.barn)
              : it.fc
                ? bName(it.fc.b.k).replace(" 돈군", "") + " " + tn(it.fc.p.feed)
                : it.feed
                  ? tn(it.feed.f)
                  : it.ann
                    ? tn(it.ann.name)
                    : it.lit
                      ? it.s.id
                      : it.t
                        ? it.t.title
                        : it.s
                          ? it.s.id
                          : it.b
                            ? batchAt(it.b) + " " + tn(it.v.p.name)
                            : it.item
                              ? tn(it.item.name)
                              : it.order
                                ? `${t("정액 주문 (교배 하루 전)").split(" (")[0]} ${it.order.order}`
                                : it.day
                                  ? t(it.day.barn)
                                  : t(it.r.data.barn); // 돈사 이름은 작업자 언어로 (밤 점검 2026-12-16)
  return it.s && reguMateSows().has(it.s.id) ? x + "(" + t("레규") + ")" : x;
} // (레규) = 정시 교배 그룹 모돈(84)
function todoBtn(x) {
  const left = leftOf(x),
    fin = left === 0;
  const who = assignOf(TODAY, x.k);
  const names =
    (who ? `${t("담당")} ${t(who)} · ` : "") +
    x.items.map(itemShort).slice(0, 5).join(", ") +
    (x.items.length > 5 ? " …" : "");
  return `<button class="todo ${fin ? "alldone" : ""}" type="button" data-a="todo" data-v="${x.k}"><span class="bar" style="background:${fin ? "var(--accent)" : x.sev === "bad" ? "var(--red)" : x.sev === "warn" ? "var(--amber)" : "var(--accent)"}"></span><span><b>${t(x.t)}</b><i class="tq" style="width:${x.items.length ? ((x.items.length - left) / x.items.length) * 100 : 0}%"></i><small>${fin ? t("모두 완료") + " · " : ""}${esc(names)}</small></span><span class="n" style="color:${fin ? "var(--accent)" : x.sev === "bad" ? "var(--red)" : x.sev === "warn" ? "var(--amber)" : "var(--ink)"}">${fin ? "✓" : left}<small>/${x.items.length}</small></span></button>`;
}
function vTodo() {
  const todos = myTodoFilter(sortTodos(buildTodos())),
    st = stalls(),
    must = todos.filter(x => !todoIsCheck(x.k)),
    chk = todos.filter(x => todoIsCheck(x.k));
  if (isPC()) return vTodoPc(todos, must, chk, st);
  let h = `<div class="pagehd"><h2>${t("할 일")}</h2></div>`;
  h += questHead(todos) + myTodoBar() + todoSortBar() + supplyCard(todos) + hoBox();
  h += `<div class="sec-t">${t("꼭 할 일")} <span>${must.reduce((s, x) => s + bLeft(x), 0)}${t("묶음")}</span></div>`;
  h += must.length
    ? `<div class="todolist">${must.map(todoBtn).join("")}</div>`
    : `<div class="empty">${t("오늘 할 일이 없습니다.")}</div>`;
  if (!ROOKIE) h += closeBox();
  h += dfBox();
  if (chk.length)
    h += `<div class="sec-t">${t("확인만")} <span>${t("퀘스트에 넣지 않음")}</span></div><div class="todolist tl-chk">${chk.map(todoBtn).join("")}</div>`;
  h += `<div class="sec-t">${t("장기 무변동 개체")} <span>${st.length}</span></div>`;
  h += `<div class="note">${t("일정 기간 기록 변화가 없는 모돈입니다. 기록이 빠졌는지 확인해 주세요. 기준 일수는 설정에서 바꿀 수 있습니다.")}</div>`;
  h += st.length
    ? st
        .map(
          x =>
            `<div class="stall-it"><div style="min-width:0"><div class="sow-top" style="justify-content:flex-start;gap:8px"><button type="button" class="sow-no" data-a="sowd" data-v="${x.s.id}">${x.s.id}<span class="chev">›</span></button><span class="stage ${x.i.cls}">${x.i.label}</span></div><div class="why" style="color:${x.sev === "bad" ? "var(--red)" : "var(--amber)"}">${x.why}</div><div class="sow-loc">${t("현재")} ${t(x.s.loc)} · ${x.i.sub}</div></div></div>`
        )
        .join("")
    : `<div class="empty">${t("기록이 멈춘 개체가 없습니다.")}</div>`;
  return h;
}
function openTodo(k) {
  const x = buildTodos().find(q => q.k === k);
  if (!x) {
    closeSheet();
    return;
  }
  const rows = x.items
    .map(it => {
      const key = tdKey(k, itemTarget(it));
      return { it, key, log: tdLog(key) };
    })
    .sort((a, b) => (a.log ? 1 : 0) - (b.log ? 1 : 0));
  // 창이 열려 있는 동안은 처음 순서 그대로(체크한 줄이 내려가 같은 자리를 또 누르면 다음 일이 완료되던 것)
  if (!ui.tdOrd || ui.tdOrd.k !== k) ui.tdOrd = { k, L: rows.map(r => r.key) };
  const pos = r => (ui.tdOrd.L.includes(r.key) ? ui.tdOrd.L.indexOf(r.key) : 999);
  rows.sort((a, b) => pos(a) - pos(b));
  const done = rows.filter(r => r.log).length;
  const gfx = k === "gfchg" && rows.length > 0; // 구간별·칸 순서 목록(47g)
  const items = gfx
    ? gfTodoBody(x, rows)
    : rows
        .map(({ it, key, log }) => {
          const ck =
            x.k === "pending"
              ? ""
              : `<div class="tdck"><label class="ckbox"><input type="checkbox" data-tdk="${key}" data-tdt="${esc(x.t)}" data-tdtarget="${esc(tdName(it))}" ${it.s ? `data-tdsow="${it.s.id}"` : ""} ${log ? "checked" : ""}><span>${log ? `${t("완료")} · ${esc(t(log.user))} ${kTime(log.at)}` : t("조치 완료 체크")}</span></label><input type="text" data-tdm="${key}" placeholder="${t("조치 내용 (예: 재발 없음, 수의사 확인)")}" value="${esc(log ? log.memo : ui.memo[key] || "")}" aria-label="${t("내용")}">${!log && dfCan(k) ? dfBtn(dfKey(k, it), "미루기") : ""}</div>`;
          if (it.b)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${batchAt(it.b)} · ${tn(it.v.p.name)}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : "var(--amber)"}">${VST[it.v.st][1]}</span></div><div class="sow-meta">${bAge(it.b)}w · ${t(stagePlan(bAge(it.b)))} · ${it.v.done}/${it.v.need}${t("두")}</div><div class="prog-bar"><i style="width:${Math.min(100, (it.v.done / it.v.need) * 100)}%"></i></div><div class="acts"><button class="act pri" type="button" data-a="input" data-v="돈군백신" data-batch="${it.b.k}" data-vax="${it.v.p.name}">${t("접종 기록")}</button></div>${ck}</div>`;
          if (it.item)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(tn(it.item.name))}</b><span class="dstate ds-wait">${t("재고 부족")}</span></div><div class="sow-meta">${t(it.item.cat)} · ${it.label}</div><div class="acts"><button class="act pri" type="button" data-a="input" data-v="재고" data-item="${it.item.id}">${t("입고 기록")}</button></div>${ck}</div>`;
          if (it.vcnt)
            return `<div class="sow"><div class="sow-top"><b>${t("백신 재고 실사")}</b><span class="dd">${esc(it.label)}</span></div><div class="acts"><button class="act pri" type="button" data-a="vxOpen" data-v="count">${t("실사하기")}</button></div></div>`;
          if (it.hz)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>💉 ${esc(tn(it.hz.name))}</b><span class="dd">${it.hz.sows.length}${t("두")}</span></div><div class="sow-meta">${esc(it.label)}</div><div class="sow-meta">${it.hz.sows.map(esc).join(", ")}</div>${ck}</div>`;
          if (it.mv)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${bLbl(it.mv.b.k)} · ${t(it.mv.from)} → ${t(it.mv.to)}</b></div><div class="sow-meta">${esc(it.label)}</div><div class="acts"><button class="act pri" type="button" data-a="mvIn" data-v="${esc(it.mv.key)}">${t("이동 기록")}</button></div>${ck}</div>`;
          if (it.rgm)
            return `<div class="sow"><div class="sow-top"><b>${t("정시 교배")}</b></div><div class="sow-meta">${esc(it.label)}</div><div class="acts"><button class="act pri" type="button" data-a="rgmOpen" data-v="${esc(it.rgm)}">${t("교배 기록")}</button></div></div>`;
          if (it.rg)
            return `<div class="sow"><div class="sow-top"><b>${t("레규메이트 급여")}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : "var(--amber)"}">${esc(it.label.split(" · ")[0])}</span></div><div class="sow-meta">${esc(it.label)}</div><div class="acts"><button class="act pri" type="button" data-a="reguFeed" data-v="${esc(it.rg)}">${t("급여 완료")}</button></div></div>`;
          if (it.emp)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(it.emp.name)}</b><span class="dd" style="color:var(--red)">${t("비었음")} ${it.emp.days}${t("일째")}</span></div><div class="sow-meta">${it.label}</div><div class="acts">${fcBoss() ? `<button class="act pri" type="button" data-a="empIn" data-v="${esc(it.emp.f)}">${t("입고 기록")}</button>` : ""}<button class="act" type="button" data-a="tab" data-v="feedchk">${t("잔량 다시 보기")}</button></div>${ck}</div>`;
          if (it.feed)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(tn(it.feed.f))}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : "var(--amber)"}">${it.feed.days}${t("일분")}</span></div><div class="sow-meta">${it.label}</div>${fcBoss() ? `<div class="acts"><button class="act pri" type="button" data-a="input" data-v="사료">${t("입고 기록")}</button></div>` : ""}${ck}</div>`;
          if (it.fc)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${bLbl(it.fc.b.k)} → ${esc(tn(it.fc.p.feed))}</b><span class="dd">${t(stagePlan(bAge(it.fc.b)))}</span></div><div class="sow-meta">${it.label}</div>${ck}</div>`;
          if (it.am)
            return `<div class="sow"><div class="sow-top"><b>${esc(t(it.am.barn))}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : it.sev === "warn" ? "var(--amber)" : "var(--muted)"}">${t("미점검")}</span></div><div class="sow-meta">${it.label}</div><div class="acts"><button class="act pri" type="button" data-a="tab" data-v="morning">${t("아침 점검")}</button></div></div>`;
          if (it.fdv)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(tn(it.fdv.f))}</b><span class="dd dv-${it.fdv.k}">${it.fdv.w.r >= 1 ? "+" : ""}${Math.round((it.fdv.w.r - 1) * 100)}% · ${t(it.fdv.l)}</span></div><div class="sow-meta">${esc(feedZone(it.fdv.f))}</div><div class="sow-meta">💡 ${devTip(it.fdv.f, it.fdv.k)}</div><div class="acts"><button class="act" type="button" data-a="chDetail" data-v="dev:${esc(it.fdv.f)}">${t("근거 보기")} ›</button></div>${ck}</div>`;
          if (it.fc2)
            return `<div class="sow"><div class="sow-top"><b>${esc(tn(it.fc2.bin ? it.fc2.bin.name : it.fc2.k))}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : "var(--amber)"}">${t("점검 전")}</span></div><div class="sow-meta">${it.label}</div><div class="acts"><button class="act pri" type="button" data-a="tab" data-v="feedchk">${t("사료 잔량 점검")} ›</button></div></div>`;
          if (it.cm)
            return `<div class="sow"><div class="sow-top"><b>${esc(L(it.cm.type))}</b><span class="dd" style="color:var(--red)">${kDate(it.cm.day)}</span></div><div class="sow-meta">${it.label}</div><div class="acts"><button class="act pri" type="button" data-a="input" data-v="${it.cm.type}" data-date="${it.cm.day}">${t("입력")}</button><button class="act warn" type="button" data-a="cmZero" data-v="${it.cm.day}|${it.cm.type}">${t("없음")}</button></div></div>`;
          if (it.ho)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(hoText(it.ho))}</b></div><div class="sow-meta">${it.label}</div>${hoCheck(it.ho, ck, x.k)}</div>`;
          if (it.ann)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(tn(it.ann.name))}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : "var(--amber)"}">${t("연간 일괄")}</span></div><div class="sow-meta">${it.label}</div>${ck}</div>`;
          if (it.order)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${itemShort(it)}</b></div><div class="sow-meta">${it.label}</div>${ck}</div>`;
          if (it.pending && it.day)
            return `<div class="sow"><div class="sow-top"><b>${esc(it.day.barn)} · ${t("하루 합계")} ${it.day.total}${t("두")}</b></div><div class="sow-meta">${kDate(it.day.date)} · ${it.day.cnt}${t("건")}</div><div class="acts"><button class="act pri" type="button" data-a="judge" data-v="d:${it.day.date}">${t("판단하러 가기")}</button></div></div>`;
          if (it.pending)
            return `<div class="sow"><div class="sow-top"><b>${esc(summary(it.r))}</b></div><div class="sow-meta">${kDate(it.r.workDate)} · ${esc(pName(it.r.user))}</div><div class="acts"><button class="act pri" type="button" data-a="judge" data-v="d:${it.r.workDate}">${t("판단하러 가기")}</button></div></div>`;
          if (it.t)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(it.t.title)}</b><span class="dd" style="color:${it.sev === "bad" ? "var(--red)" : "var(--muted)"}">${it.label}</span></div><div class="chipwrap">${it.t.acts.map(a => `<span class="chip wrap" style="padding:4px 10px;font-size:12.5px">${esc(t(a))}</span>`).join("")}</div>${it.t.memo ? `<div class="sow-meta">${esc(it.t.memo)}</div>` : ""}${ck}</div>`;
          if (!it.s)
            return `<div class="sow ${log ? "done" : ""}"><div class="sow-top"><b>${esc(t(it.r.data.barn))}</b><span class="dd">D−${it.d}</span></div><div class="sow-meta">${esc(tn(it.r.data.name))} · ~${kDate(it.r.data.withdraw)}</div>${ck}</div>`;
          let acts = "";
          if (x.act === "check")
            acts = `<div class="acts"><button class="act pri" type="button" data-a="chk" data-v="임신" data-sow="${it.s.id}">${t("임신")}</button><button class="act warn" type="button" data-a="chk" data-v="재발" data-sow="${it.s.id}">${t("재발")}</button><button class="act bad" type="button" data-a="chk" data-v="공태" data-sow="${it.s.id}">${t("공태")}</button></div>`;
          else if (x.act === "tab:bcsmap")
            acts = `<div class="acts"><button class="act pri" type="button" data-a="tab" data-v="bcsmap">🗺 ${t("배치도로 BCS 입력")}</button></div>`;
          else if (x.act === "regunew")
            acts = `<div class="acts"><button class="act pri" type="button" data-a="reguEmpty">${t("레규 시작")}</button><button class="act" type="button" data-a="input" data-v="교배" data-sow="${it.s.id}">${t("발정 왔음 · 교배")}</button></div>`;
          else if (x.act === "movein")
            acts = `<div class="acts"><button class="act pri" type="button" data-a="movein" data-v="${it.s.id}">${t("분만사로 이동 완료")}</button></div>`;
          else if (x.act === "cull")
            acts = can("cull")
              ? `<div class="acts"><button class="act bad" type="button" data-a="sowd" data-v="${it.s.id}">도태 처리하러 가기</button></div>`
              : "";
          else if (it.lit) acts = litChips(it, tdKey(k, itemTarget(it)));
          else if (!x.act) acts = "";
          else
            acts = `<div class="acts"><button class="act pri" type="button" data-a="input" data-v="${x.act}" data-sow="${it.s.id}"${it.vx ? ` data-vname="${esc(it.vx.name)}"` : ""}${x.k === "mate2" ? ` data-round="${it.round}"` : ""}>${esc(L(x.act))} ${t("입력")}</button></div>`;
          return sowCard(it.s, {
            noDid: true, // 아래 이유 줄에 이미 나옴
            noLoc: true,
            cls: log ? "done" : "",
            acts:
              `<div class="sow-meta" style="color:${it.sev === "bad" ? "var(--red)" : it.sev === "warn" ? "var(--amber)" : "var(--muted)"};font-weight:700">${it.label} · ${t("현재")} ${t(it.s.loc)}</div>` +
              acts +
              ck
          });
        })
        .join("");
  ctx = { k: "todo", v: k };
  const who = assignOf(TODAY, k);
  $("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(t(x.t))}"><div class="sh-hd"><h2 style="flex-wrap:wrap">${t(x.t)} ${x.k === "pending" ? "" : `<span class="prog">${done}/${rows.length} ${t("완료")}</span>`}${can("assign") ? `<button type="button" class="sbtn" data-a="assign" data-v="${TODAY}|${k}">${who ? t("담당") + " " + who : t("담당 지정")}</button>` : who ? `<span class="sbtn">${t("담당")} ${who}</span>` : ""}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd">${x.k === "svax" && rows.length ? `<button class="act pri" type="button" data-a="vaxAll" style="width:100%;padding:12px">💉 ${t("남은 모돈 한꺼번에 접종 기록")} (${rows.length}${t("두")})</button>` : ""}${x.k === "pending" || gfx ? "" : `<div class="note">${t("조치를 마치면 체크하고 한 줄로 적어 두세요. 체크한 내용은 타임라인에 남습니다.")}</div>`}${dfCan(k) && rows.length - done > 1 ? dfBtn(k + "|*", "남은 것 모두 미루기") : ""}${items}</div></div></div>`;
}
// 모돈 돈사 버튼: 칸 있는 돈사 = 배치도로, 칸 없는 위치(후보·격리 등) = 그 위치 목록으로
function sowBarns() {
  const A0 = activeSows(),
    M = BM_BARNS(),
    L = [...M, ...SOW_LOCS.filter(l => !M.includes(l) && A0.some(s => s.loc === l))];
  return `<div class="su-q">${t("어느 돈사를 볼까요?")}</div><div class="sa-barns">${L.map(b => {
    const n = A0.filter(s => s.loc === b).length;
    return `<button type="button" class="act" data-a="soBarn" data-v="${esc(b)}">${esc(t(b))}<br><small class="sow-meta">${n}${t("두")}${M.includes(b) ? ` / ${barnOcc(b).S.length}${t("칸")}` : ""}</small></button>`;
  }).join("")}</div>`;
}
function vSows() {
  if (ui.sa) return vSowAdd(); // + 모돈 추가 진행 중(61a)
  const all = state.sows.map(s => ({ s, i: statusOf(s) }));
  const cnt = k =>
    k === "발정관찰"
      ? all.filter(x => x.i.heat).length
      : k === "도태후보"
        ? all.filter(x => cullWhy(x.s)).length
        : k === "레규"
          ? all.filter(x => reguNow()[x.s.id]).length
          : all.filter(x => matchStatus(x.s, x.i, k)).length;
  const pc = isPC(),
    byBarn = ui.soView !== "list" && !ui.sowQ && ui.sf === "전체" && (!ui.sowLoc || ui.sowLoc === "전체"),
    views = `<div class="chips"><button type="button" class="chip ${byBarn ? "on" : ""}" data-a="soView" data-v="barn">${t("돈사별")}</button><button type="button" class="chip ${byBarn ? "" : "on"}" data-a="soView" data-v="list">${t("모돈 목록")}</button></div>`,
    toBreed = `<button class="act${pc ? "" : " pri"}" type="button" data-a="tab" data-v="breed">${t("번식")} ›</button>`;
  let h = `<div class="pagehd" style="justify-content:space-between"><h2>${t("모돈")}</h2>${pc ? views + toBreed : ""}<button class="act pri" type="button" data-a="sowAdd">+ ${t("모돈 추가")}</button></div>`;
  // 돈사 고르기 → 배치도(42b) → 칸을 누르면 모돈 (대표 2027-01-01, 돈군 탭과 같은 흐름). 번호를 찾거나 상태를 고르면 목록
  if (!pc || !byBarn)
    h += `<input type="search" id="sowQ" inputmode="numeric" pattern="[0-9]*" placeholder="${t("모돈번호 검색")}" value="${esc(ui.sowQ)}" aria-label="${t("모돈번호 검색")}">`;
  if (!pc) h += `<div class="acts" style="margin:-4px 0 4px">${toBreed}</div>` + views;
  if (byBarn && pc)
    return (
      h +
      pcSowMap([
        ...BM_BARNS(),
        ...SOW_LOCS.filter(l => !BM_BARNS().includes(l) && all.some(x => x.s.loc === l && x.i.key !== "도태됨"))
      ])
    );
  if (byBarn) return h + sowBarns();
  h += sowTools();
  h += `<div class="chips">${[["전체", "전체"], ["발정관찰", "발정 관찰"], ["레규", "레규 중"], ["도태후보", "도태 후보"], ...STATUS_KEYS].map(([k, l]) => `<button type="button" class="chip ${ui.sf === k ? "on" : ""}" data-a="sf" data-v="${k}">${t(l)} ${cnt(k)}</button>`).join("")}</div>`;
  const list = all
    .filter(
      x =>
        (ui.sf === "발정관찰"
          ? x.i.heat
          : ui.sf === "도태후보"
            ? !!cullWhy(x.s)
            : ui.sf === "레규"
              ? !!reguNow()[x.s.id]
              : matchStatus(x.s, x.i, ui.sf)) &&
        (!ui.sowLoc || ui.sowLoc === "전체" || x.s.loc === ui.sowLoc) &&
        sowMatch(x.s.id, ui.sowQ) !== null
    )
    .sort((a, b) => sowMatch(a.s.id, ui.sowQ) - sowMatch(b.s.id, ui.sowQ) || a.s.id.localeCompare(b.s.id));
  h += `<div class="note">${ui.sf === "도태됨" ? "도태된 모돈도 기록이 모두 보관되어 있습니다. 번호를 누르면 생애 기록을 볼 수 있습니다." : t("모돈을 누르면 상세 정보가 열립니다. 위치는 상세 화면에서 바꿉니다.")}</div>`;
  h += list.length
    ? `<div class="sowtiles">${sortSows(list)
        .map(x => sowTile(x.s, x.i))
        .join("")}</div>`
    : `<div class="empty">-</div>`;
  return h;
}
function sowCard(s, opts = {}) {
  const i = statusOf(s);
  return `<div class="sow ${opts.cls || ""} ${i.key === "도태됨" ? "culled" : ""}">
    <div class="sow-top"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${opts.noLink ? `<span class="sow-no">${s.id}</span>` : `<button type="button" class="sow-no" data-a="sowd" data-v="${s.id}" aria-label="${s.id}">${s.id}<span class="chev">›</span></button>`}<span class="sow-meta">${i.gilt ? t("후보돈") : i.parity + t("산")}</span></div>
      <span class="tags">${i.heat ? `<span class="heat">${t("발정 관찰")}</span>` : ""}${s.cullPlan && i.key !== "도태됨" ? `<span class="ptag">${t("도태 예정")}</span>` : ""}<span class="stage ${i.cls}">${i.label}</span></span></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span class="sow-sub ${sowNextTxt(s, i)[1] ? "late" : ""}">${sowNextTxt(s, i)[0]}</span><span class="sow-loc">${t(s.loc)}</span></div>${opts.noDid ? "" : sowDid(s, i)}
    ${opts.noLoc || i.key === "도태됨" || !sowMine(s.id) ? "" : `<div class="seg" role="group" aria-label="${s.id}">${SOW_LOCS.map(l => `<button type="button" class="${s.loc === l ? "on" : ""}" data-a="loc" data-v="${l}" data-sow="${s.id}">${t(l)}</button>`).join("")}</div>`}
    ${opts.acts || ""}
  </div>`;
}
// 그날 기록 확인(예전 ‘마감’ 탭 → 할 일 안으로 합침, 대표 2027-01-01 ‘마감이랑 할 일이랑 같잖아’)
function closeBox() {
  const day = ui.closeDay,
    m = missCount(day);
  let h = `<div class="sec-t" id="closeBox">${t("기록 확인")} <span>${t("적었는지, 없었는지만 누르세요")}</span></div><div class="datebar"><button type="button" data-a="cday" data-v="-1" aria-label="-1">‹</button><b>${day === TODAY ? t("오늘") + " · " : ""}${kDate(day)}</b><button type="button" data-a="cday" data-v="1" aria-label="+1" ${day >= TODAY ? "disabled style='opacity:.3'" : ""}>›</button></div>`;
  h += DAILY.map(q => {
    const s = dayStatus(day, q);
    return `<div class="cl ${s.s === "miss" ? "miss" : ""}"><b>${esc(L(q))}</b><span class="btns">${
      s.s === "ok"
        ? `<span class="pill p-ok">${s.n}${t("건")}</span><button class="act" type="button" data-a="input" data-v="${q}" data-date="${day}" style="padding:4px 9px;font-size:12px">${t("보기")}</button>`
        : s.s === "zero"
          ? `<span class="pill p-zero">${t("오늘 없음")}</span><button class="act" type="button" data-a="unzero" data-v="${q}" style="padding:4px 9px;font-size:12px">${t("취소")}</button>`
          : `<button class="act" type="button" data-a="input" data-v="${q}" data-date="${day}" style="padding:6px 10px">${t("입력")}</button><button class="act warn" type="button" data-a="zero" data-v="${q}" style="padding:6px 10px">${t("없음")}</button>`
    }</span></div>`;
  }).join("");
  const pend = deadPending().filter(x => (x.r ? x.r.workDate : x.day.date) === day).length;
  if (pend)
    h += `<button class="banner" type="button" data-a="input" data-v="폐사" data-date="${day}"><b>${t("판단 대기 폐사")} ${pend}</b><span>${t("조치가 필요한지 정해 주세요")} ›</span></button>`;
  h += m
    ? `<div class="banner"><b>${t("미입력")} ${m}</b><span>${t("‘입력’ 또는 ‘없음’을 눌러 주세요. ‘없음’은 성적에 0으로 들어갑니다.")}</span></div>`
    : `<div class="banner info"><b>${t("기록 확인 끝")}</b><span>${kDate(day)} ${t("매일 기록이 모두 확인되었습니다.")}</span></div>`;
  return h;
}
