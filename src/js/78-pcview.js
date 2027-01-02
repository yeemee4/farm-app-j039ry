/* ===== PC 화면 배치 (대표 2027-01-02 ‘디자인 시스템이 적용된 PC’) =====
   모양은 src/css/86-pc-bidam.css, 여기는 넓은 화면에서만 쓰는 배치. 버튼·기능은 휴대폰과 같은 것(data-a)을 그대로 씀 */
// 할 일 묶음 → 입력 그림
const PC_ICON = {
  pending: "폐사",
  handover: "조치",
  hocheck: "조치",
  closemiss: "특이사항",
  binempty: "사료",
  regu: "급여",
  regumate: "교배",
  horm: "약품",
  feedchk: "사료",
  feeddev: "사료",
  gfchg: "급여",
  bcsdue: "BCS",
  task: "조치",
  am: "실사",
  induce: "분만",
  farrow: "분만",
  movein: "이동",
  lit: "약품",
  svax: "백신",
  bvax: "돈군백신",
  annual: "백신",
  mate2: "교배",
  mate: "교배",
  regunew: "도태",
  remate: "교배",
  ret: "임신확인",
  wean: "이유",
  move: "이동",
  order: "재고",
  feedord: "사료",
  feedchg: "사료",
  vaxcnt: "실사",
  stock: "재고",
  withdraw: "약품",
  cull: "도태"
};
// PC 에서만 한 번 더 싸는 칸(휴대폰은 그대로)
const pcW = (cls, h) => (isPC() ? `<div class="${cls}">${h}</div>` : h);
const pcBar = pct => `<i class="pc-bar"><u style="width:${Math.max(0, Math.min(100, pct))}%"></u></i>`;
// 할 일 한 줄: 그림 · 이름 · 담당 · 한 것/전체 · 열기 (누르면 휴대폰과 같은 할 일 창)
function pcTodoRow(x) {
  const left = leftOf(x),
    n = x.items.length,
    who = assignOf(TODAY, x.k),
    k = PC_ICON[x.k] || "특이사항";
  return `<button class="pc-td ${left ? "" : "fin"} ${x.sev === "bad" && left ? "bad" : ""}" type="button" data-a="todo" data-v="${x.k}">${icon(k)}<span class="pc-tt"><b>${t(x.t)}</b><small>${esc(x.items.map(itemShort).slice(0, 6).join(", "))}${n > 6 ? " …" : ""}</small></span><span class="pc-who">${who ? esc(t(who)) : ""}</span><span class="pc-pr"><b>${n - left} / ${n}</b>${pcBar(n ? ((n - left) / n) * 100 : 0)}</span><em>${left ? t("열기") : t("완료")}</em></button>`;
}
function vHomePc(alerts) {
  const todosA = buildTodos(),
    q = questStat(todosA.filter(x => !todoIsCheck(x.k))),
    c = statusCounts(),
    P = amProg(),
    st = stalls(),
    B = liveBatches(),
    hd = B.reduce((a, b) => a + bHeads(b, bAge(b)), 0),
    ST = [
      ["발정대기", "발정 대기"],
      ["확인전", "확정 전"],
      ["임신", "임신"],
      ["분만임박", "분만 임박"],
      ["포유", "포유"],
      ["재발공태", "재발·공태"]
    ].map(([k, l], i) => ({ k, l, n: c[k] || 0, i })),
    tot = activeSows().length;
  let h = alerts;
  h += `<div class="pc-sum"><button type="button" class="pc-c gr" data-a="tab" data-v="todo"><small>${t("오늘 할 일")}</small><b>${q.tot - q.done}<i>${t("남은")}</i></b>${pcBar(q.pct)}<span>${q.done} / ${q.tot} ${t("완료")}</span></button>`;
  h += `<section class="pc-c ro"><button type="button" class="pc-h1" data-a="tab" data-v="sows"><small>${t("모돈")}</small><b>${tot}<i>${t("두")}</i></b></button><div class="pc-stk">${ST.map(x => (x.n ? `<u class="s${x.i}" style="flex:${x.n}"></u>` : "")).join("")}</div><div class="pc-lg">${ST.map(x => `<button type="button" data-a="sowFilter" data-v="${x.k}"><u class="s${x.i}"></u>${t(x.l)} <b>${x.n}</b></button>`).join("")}${[
    ["발정관찰", "발정 관찰", c.heat],
    ["후보", "후보돈", c["후보"]]
  ]
    .map(([k, l, n]) => `<button type="button" data-a="sowFilter" data-v="${k}">${t(l)} <b>${n || 0}</b></button>`)
    .join("")}</div></section>`;
  h += `<button type="button" class="pc-c" data-a="tab" data-v="batch"><small>${t("돈군")}</small><b>${hd.toLocaleString()}<i>${t("두")}</i></b><span>${B.length}${t("군")}</span></button>`;
  h += `<button type="button" class="pc-c" data-a="tab" data-v="morning"><small>${t("아침 점검")}</small><b>${P.done}<i>/ ${P.all}</i></b>${pcBar(P.all ? (P.done / P.all) * 100 : 0)}<span>${FARM.morning.due}${t("까지")}</span></button></div>`;
  const L = sortTodos(todosA.filter(x => x.k !== "am")),
    S = [...L.filter(x => leftOf(x)), ...L.filter(x => !leftOf(x))];
  h += `<div class="pc-two"><div class="pc-col"><section class="pc-box"><header><h3>${t("오늘 할 일")}</h3><button type="button" data-a="tab" data-v="todo">${t("전체 보기")} ›</button></header>${S.length ? S.slice(0, 8).map(pcTodoRow).join("") : `<div class="empty">${t("오늘 할 일이 없습니다.")}</div>`}${
    st.length
      ? `<button class="pc-td" type="button" data-a="tab" data-v="todo">${icon("특이사항")}<span class="pc-tt"><b>${t("장기 무변동 개체")}</b><small>${st
          .slice(0, 6)
          .map(x => x.s.id)
          .join(
            ", "
          )}${st.length > 6 ? " …" : ""}</small></span><span class="pc-who"></span><span class="pc-pr"><b>${st.length}${t("두")}</b></span><em>${t("열기")}</em></button>`
      : ""
  }</section>`;
  h += `<section class="pc-box"><header><h3>${t("즐겨찾기")}</h3><span>${t("빨간 테두리 = 오늘 아직 안 넣은 기록")}</span></header><div class="qgrid q4">${QUICK.filter(
    q => !(state.labels.hide || {})[q]
  )
    .map(quickBtn)
    .join("")}</div></section></div>`;
  const F = DASH_P.feed(),
    ev = calEvents().ev;
  h += `<div class="pc-col">${dayCard()}<section class="pc-box pc-feed"><header><h3>${F[0]}</h3><span>${F[1]}</span></header>${F[2]}</section><section class="pc-box"><header><h3>${t("다가오는 일")}</h3><button type="button" data-a="tab" data-v="cal">${t("주간 달력")} ›</button></header><div class="pc-wk">${[
    1, 2, 3, 4, 5, 6
  ]
    .map(i => {
      const d = addDays(TODAY, i),
        g = {};
      (ev[d] || []).forEach(([k]) => (g[k] = (g[k] || 0) + 1));
      const E = Object.entries(g);
      return `<button type="button" data-a="pcDay" data-v="${d}"><b>${kDate(d)}</b><span>${E.length ? E.map(([k, n]) => `<i>${esc(tyName(k))} ${n}</i>`).join("") : `<i class="no">-</i>`}</span></button>`;
    })
    .join("")}</div></section></div></div>`;
  return h;
}
const tyName = k => L(k); // vHomePc 안에서 L 은 할 일 목록
// 할 일: 왼쪽 = 할 일 표, 오른쪽 = 진행률·준비물·업무 지시·마감
// 할 일 오른쪽: 아래로 길게 쌓지 않고 제목(탭)을 누르면 그 내용으로 바뀜(대표 2027-01-02 ‘스크롤을 많이 해야 된다’)
function pcTodoTabs(st) {
  const df = dfBox(),
    L = [
      ["ho", "업무 지시", 0, hoBox],
      ...(ROOKIE ? [] : [["close", "기록 확인", missCount(ui.closeDay), closeBox]]),
      ...(df ? [["df", "미룬 일", dfList().length, () => df]] : []),
      ...(st.length ? [["st", "장기 무변동", st.length, () => pcStill(st)]] : [])
    ],
    on = L.find(x => x[0] === ui.pcTd) || L[0];
  return `<section class="pc-box pc-tabs"><header role="tablist">${L.map(
    ([k, n, c]) =>
      `<button type="button" role="tab" aria-selected="${k === on[0]}" class="${k === on[0] ? "on" : ""}" data-a="pcTd" data-v="${k}">${t(n)}${c ? `<i>${c}</i>` : ""}</button>`
  ).join("")}</header><div class="pc-tab k-${on[0]}">${on[3]()}</div></section>`;
}
const pcStill = st =>
  st
    .map(
      x =>
        `<button type="button" class="pc-st" data-a="sowd" data-v="${x.s.id}"><b>${x.s.id}</b><span>${x.why}</span><small>${t(x.s.loc)}</small></button>`
    )
    .join("");
function vTodoPc(todos, must, chk, st) {
  const box = (ti, sub, L) =>
    L.length
      ? `<section class="pc-box"><header><h3>${ti}</h3><span>${sub}</span></header>${L.map(pcTodoRow).join("")}</section>`
      : "";
  return `<div class="pagehd"><h2>${t("할 일")}</h2><span class="pc-tools">${myTodoBar()}${todoSortBar()}</span></div><div class="pc-two"><div class="pc-col">${
    box(t("꼭 할 일"), `${must.reduce((s, x) => s + bLeft(x), 0)}${t("묶음")}`, must) ||
    `<div class="empty">${t("오늘 할 일이 없습니다.")}</div>`
  }${box(t("확인만"), t("퀘스트에 넣지 않음"), chk)}</div><div class="pc-col">${questHead(todos)}${supplyCard(todos)}${pcTodoTabs(st)}</div></div>`;
}
// 왼쪽 돈사 목록 · 가운데 배치도 · 오른쪽 = 누른 칸(방) 정보 자리 (정보 창은 휴대폰과 같은 것, 자리만 오른쪽에 고정 86 css)
function pcBarns(names, cur, act, info) {
  return `<nav class="pc-box pc-barns" aria-label="${t("돈사")}"><header><h3>${t("돈사")}</h3></header>${names
    .map(b => {
      const [txt, pct] = info(b);
      return `<button type="button" class="${b === cur ? "on" : ""}" data-a="${act}" data-v="${esc(b)}"><b>${esc(t(b))}</b><span>${txt}</span>${pct == null ? "" : pcBar(pct)}</button>`;
    })
    .join("")}</nav>`;
}
const pcSowInfo = b => {
  if (FARM.pens[b]) {
    const P = pensOf(b),
      n = P.filter(p => penWeeks(b, p.id) != null || penCnt(b, p.id)).length;
    return [`${n} / ${P.length}${t("방")}`, (n / P.length) * 100];
  }
  if (!BM_BARNS().includes(b)) return [`${activeSows().filter(s => s.loc === b).length}${t("두")}`, null];
  const o = barnOcc(b),
    n = Object.keys(o.occ).length;
  return [`${n} / ${o.S.length}${t("칸")}`, (n / o.S.length) * 100];
};
const pc3 = (left, title, mid) =>
  `<div class="pc3">${left}<section class="pc-box pc-mid"><header><h3>${esc(t(title))}</h3></header>${mid}</section><aside class="pc-box pc-side"><b>${t(FARM.pens[title] ? "방을 누르면 여기에 나옵니다" : "칸을 누르면 여기에 나옵니다")}</b></aside></div>`;
function pcSowMap(B) {
  const b = ui.bm && B.includes(ui.bm) ? ui.bm : B[0];
  return pc3(pcBarns(B, b, "pcBarn", pcSowInfo), b, FARM.pens[b] ? vPenMap(b) : bmRoom(b));
}
function pcBatchMap() {
  const N = state.cfg.stage.map(([n]) => n),
    pens = PEN_BARNS(),
    hd = n => barnBatches(n).reduce((a, b) => a + bHeads(b, bAge(b)), 0),
    b = pens.includes(ui.bp) ? ui.bp : pens.slice().sort((x, y) => hd(y) - hd(x))[0];
  return pc3(
    pcBarns(N, b, "bpBarn", n => [`${hd(n).toLocaleString()}${t("두")}`, pens.includes(n) ? pcSowInfo(n)[1] : null]),
    b,
    vPenMap(b) + noPenBox(b)
  );
}
// 모니터 크기·비율에 맞춤(대표 2027-01-02 ‘1920 에서는 딱 좋다 · 무슨 비율인지 인식해서 알맞게’):
//   1920 모습을 기준으로 더 큰 창에서는 화면 전체를 같은 비율로 키움(2560 = 1.33배, 글씨·간격 함께)
//   높이도 함께 봐서 21:9 는 글씨만 알맞게 커지고, 남는 옆 공간은 칸을 더 펼침(data-wide, 86 css)
const PC_BASE = [1920, 940]; // 1920×1080 모니터에서 브라우저 창 안쪽 크기
function pcFit() {
  const d = document.documentElement,
    on = isPC() && !document.body.classList.contains("tv") && !document.body.classList.contains("login"),
    z = on ? Math.round(Math.max(1, Math.min(2.5, innerWidth / PC_BASE[0], innerHeight / PC_BASE[1])) * 100) / 100 : 1;
  PC_Z = z;
  d.style.zoom = z === 1 ? "" : z;
  d.style.setProperty("--z", z);
  if (on && innerWidth / z >= 2200) d.dataset.wide = "1";
  else delete d.dataset.wide;
}
let PC_Z = 1;
addEventListener("resize", () => {
  pcFit();
  pcDock();
});
// 정보 창 자리 = 오른쪽 빈 칸이 지금 보이는 자리(머리줄 아래)
function pcDock() {
  const e = $(".pc-side");
  if (e)
    document.documentElement.style.setProperty(
      "--dock",
      Math.max($(".hd").getBoundingClientRect().bottom + 8, e.getBoundingClientRect().top) / PC_Z + "px"
    );
}
addEventListener("scroll", pcDock, { passive: true });
// 오른쪽 정보 창: 다시 그려도 누른 칸 표시를 지키고, 다른 화면으로 가면 닫음(배경이 안 막혀 왼쪽 메뉴를 누를 수 있으므로)
let PC_CUR = "";
AFTER_RENDER.push(() => {
  pcFit();
  pcDock();
  if (!PC_CUR) return;
  if ($(".pc-side") && $("#sheetRoot").innerHTML) pcMark(PC_CUR);
  else closeSheet();
});
// 누른 칸 표시(정보 창이 열려 있는 동안)
function pcMark(v) {
  PC_CUR = v && $(".pc-side") ? v : "";
  document.querySelectorAll(".pc-cur").forEach(e => e.classList.remove("pc-cur"));
  if (!v || !isPC()) return;
  document.querySelectorAll(".pc-mid [data-v]").forEach(e => e.dataset.v === v && e.classList.add("pc-cur"));
}
Object.assign(A, {
  pcFind: () => {
    Object.assign(ui, { soView: "list", sowQ: "", sf: "전체", sowLoc: "전체" });
    go("sows");
    const q = $("#sowQ");
    if (q) q.focus();
  },
  pcBarn: v => A[BM_BARNS().includes(v) || FARM.pens[v] ? "bmBarn" : "soBarn"](v),
  pcTd: v => {
    ui.pcTd = v;
    render();
  },
  pcDay: v => {
    ui.calOpen = v;
    go("cal");
  }
});
