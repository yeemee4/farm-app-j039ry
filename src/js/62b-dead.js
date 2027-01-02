/* ===== 폐사 입력 (대표 2027-01-02 ‘분만사는 모돈 복별, 다른 곳은 방별’) =====
   돈사 → 배치도에서 모돈 칸(분만사·교배사·임신사) 또는 방(돈군 돈사)을 누름 → 두수·원인 → 저장. 모르면 [모르겠어요]
   기록 = 폐사 {barn, pen(칸·방 번호), sow, stage, n, cause, bk(그 방의 돈군)}
   방 두수 = 넣은 두수(state.penN) − 그 뒤(state.penNAt) 그 방 폐사(penCnt 42c) · 복 두수 = weanGuess(20)
   모돈이 죽었으면(stage 모돈 + sow) 그 모돈은 도태된 모돈처럼 목록·할 일에서 빠짐(culledRec 20), 기록을 지우면 돌아옴 */
const isPenBarn = b => !!FARM.pens[b];
const sowDead = r => r.type === "폐사" && r.data.stage === "모돈" && !!r.data.sow;
// 방의 폐사 기록(이 방을 마지막으로 비운 뒤)
const penDead = (b, id) => {
  const c = (state.penFrom || {})[b + "|" + id];
  return recsOf("폐사").filter(
    r => r.data.barn === b && r.data.pen === id && r.data.stage !== "모돈" && (!c || r.createdAt > c.at)
  );
};
// 방 두수 넣기: 이 시각 뒤의 폐사만 빠짐
function setPenN(k, n) {
  if (n) {
    (state.penN = state.penN || {})[k] = n;
    (state.penNAt = state.penNAt || {})[k] = new Date().toISOString();
  } else {
    if (state.penN) delete state.penN[k];
    if (state.penNAt) delete state.penNAt[k];
  }
}
// 이번 산차에 이 복에서 죽은 새끼
const litterDead = id => {
  const st = sowState(id);
  return st.farrow
    ? recsOf("폐사").filter(r => r.data.sow === id && r.data.stage !== "모돈" && r.workDate >= st.farrow)
    : [];
};
const sumN = L => L.reduce((s, r) => s + (+r.data.n || 0), 0);
const deadRows = L =>
  [...L]
    .sort((a, b) => b.workDate.localeCompare(a.workDate) || b.createdAt.localeCompare(a.createdAt))
    .map(
      r =>
        `<div class="setrow"><span>${r.workDate === TODAY ? t("오늘") : kDate(r.workDate)} · ${esc(t(r.data.cause))}</span><b>${r.data.n}${t("두")}</b></div>`
    )
    .join("");
const deadBtn = (b, pen, sow) =>
  `<button class="act" type="button" data-a="deadAt" data-v="${esc([b, pen || "", sow || ""].join("|"))}">${t("폐사 기록")}</button>`;
// 모돈 상세·배치도 칸: 이번 복
function litterBox(id) {
  const st = sowState(id),
    s = state.sows.find(x => x.id === id);
  if (st.stage !== "포유" || !s) return "";
  const D = litterDead(id),
    row = (l, v) => `<div class="setrow"><span>${t(l)}</span><b>${v}${t("두")}</b></div>`;
  return `<div class="sec-t">${t("이번 복")}</div><div class="panel"><div class="sow-meta">${t("지금 새끼")}</div><div class="pen-big">${weanGuess(id)}${t("두")}</div>${row("실산", +st.live || 0)}${st.foster ? row("양자", (st.foster > 0 ? "+" : "") + st.foster) : ""}${row("폐사", sumN(D))}${deadRows(D)}<div class="acts">${deadBtn(s.loc, s.stall, id)}</div></div>`;
}
// 방 팝업: 최근 7일 폐사
function penDeadBox(b, id) {
  const D = penDead(b, id).filter(r => diff(r.workDate, TODAY) < 7);
  return `<div class="sec-t">${t("최근 7일 폐사")} <span>${sumN(D)}${t("두")}</span></div>${D.length ? deadRows(D) : `<small class="sow-meta">${t("폐사 기록 없음")}</small>`}<div class="acts">${deadBtn(b, id)}</div>`;
}
// 그날 이 칸·방에 이미 넣은 두수
const deadDay = (b, pen) => {
  const n = sumN(
    recsOf("폐사").filter(r => r.workDate === ui.in.date && r.data.barn === b && pen && r.data.pen === pen)
  );
  return n ? `✓ ${t("폐사")} ${n}${t("두")}` : "";
};
function vDead() {
  const I = ui.in,
    d = I.fv,
    b = d.barn,
    pen = isPenBarn(b),
    f = k =>
      fieldHtml(
        FORMS.폐사.f.find(x => x.k === k),
        d,
        null
      ),
    hd = (act, ti) =>
      `<div class="pagehd"><button class="back" type="button" data-a="${act}">‹ ${t("뒤로")}</button><h2>${icon("폐사")}${ti}</h2></div>`,
    date = `<div class="f"><label for="in-date">${t("작업일")} ${I.date < TODAY ? `<span class="late-note">${t("지연 입력 · 해당 날짜 성적에 반영")}</span>` : ""}</label><input type="date" id="in-date" value="${I.date}" max="${TODAY}"></div>`;
  if (!I.dk) {
    let h = hd("back", esc(L("폐사"))) + `<div class="panel">${date}</div>`;
    h += `<div class="chipwrap bm-barns">${[...BARNS]
      .sort((x, y) => dkRank(x) - dkRank(y))
      .map(
        x =>
          `<button type="button" class="chip ${x === b ? "on" : ""}" data-a="deadBarn" data-v="${esc(x)}">${esc(t(x))}</button>`
      )
      .join("")}</div>`;
    h += `<div class="su-q">${t(pen ? "몇 번 방인가요?" : b === "분만사" ? "어느 모돈의 새끼인가요?" : "어느 모돈인가요?")}</div>`;
    h += `<button class="act" type="button" data-a="deadAt" data-v="${esc(b)}||" style="width:100%;padding:13px;margin:0 0 10px">${t(pen ? "방을 모르겠어요" : "모돈을 모르겠어요")}</button>`;
    return (
      h +
      (pen
        ? penList(
            b,
            "deadAt",
            p => ({ txt: deadDay(b, p.id) }),
            `<b class="pn-n">${esc(t(b))}</b><div class="sow-meta">${t("방을 누르세요")}</div>`
          )
        : bmFloat(b, "dead") + `<div class="note bl-how bl-room">${t("칸을 누르세요")}</div>` + vBarnList(b, "dead"))
    );
  }
  const sowSelf = d.stage === "모돈",
    live =
      pen || (!d.sow && wpCnt(b, d.pen))
        ? (d.pen && penCnt(b, d.pen)) || null
        : d.sow && !sowSelf
          ? weanGuess(d.sow)
          : null,
    left = live != null ? live - (+d.n || 0) : null,
    ti = d.sow
      ? sowSelf
        ? `${esc(d.sow)} ${t("모돈")}`
        : `${esc(d.sow)} ${t("새끼")}`
      : d.pen
        ? `${esc(t(b))} ${esc(d.pen)}${t(pen ? "방" : "번 칸")}`
        : esc(t(b));
  let h = hd("deadBack", ti);
  h += `<div class="sow-meta" style="margin:0 0 10px">${[
    d.sow ? `${esc(t(b))}${d.pen ? ` ${esc(d.pen)}${t("번 칸")}` : ""}` : "",
    live != null ? `${t("지금")} ${live}${t("두")}` : "",
    I.date < TODAY ? kDate(I.date) : ""
  ]
    .filter(Boolean)
    .join(" · ")}</div><div class="panel">`;
  // 단계: 방은 돈사로 정해짐 · 분만사 칸은 새끼/모돈만 · 모르면 모두
  if (!d.sow && wpCnt(b, d.pen)); // 이유자돈 모아 둔 칸(62c)
  else if (!pen && b === "분만사" && d.pen)
    h += `<div class="f"><span class="lb">${t("누가 죽었나요?")}</span><div class="chipwrap">${[
      ["포유자돈", "새끼"],
      ["모돈", "모돈"]
    ]
      .map(
        ([v, l]) =>
          `<button type="button" class="chip wrap ${d.stage === v ? "on" : ""}" data-a="fv" data-k="stage" data-v="${v}">${t(l)}</button>`
      )
      .join("")}</div></div>`;
  else if (!d.pen && !d.sow) h += f("stage");
  if (!(sowSelf && d.sow)) h += f("n");
  h += f("cause") + f("photo");
  if (I.warn)
    h += `<div class="warnbox"><span><b>${t("확인해 주세요.")}</b><br>${I.warn.map(esc).join("<br>")}</span><div class="acts"><button class="act" type="button" data-a="warnCancel">${t("고치기")}</button><button class="act pri" type="button" data-a="force">${t("그래도 저장")}</button></div></div>`;
  return (
    h +
    `<button class="save" type="button" data-a="save" ${needMsg() ? "disabled" : ""}>${t("저장")}<span id="dkLeft">${deadLeft(left)}</span></button></div>`
  );
}
const deadLeft = n => (n != null && n >= 0 ? ` · ${t("남은 두수")} ${n}${t("두")}` : "");
// 분만사·돈군 돈사가 먼저, 교배사·임신사는 뒤
const dkRank = b => (b === "분만사" ? 0 : isPenBarn(b) ? 1 : 2);
Object.assign(A, {
  deadBarn: v => {
    Object.assign(ui.in.fv, { barn: v, stage: FARM.stageOf[v] || "모돈", pen: "", sow: "" });
    inMark();
    keepScroll(render);
  },
  // v = 돈사|칸·방|모돈 (입력 화면 밖에서도: 모돈 상세·방 팝업)
  deadAt: v => {
    const [b, pen, sow] = v.split("|");
    if (!ui.in || tab !== "input" || ui.in.type !== "폐사") openInput("폐사");
    if (!ui.in || ui.in.type !== "폐사") return;
    const I = ui.in;
    Object.assign(I.fv, {
      barn: b,
      stage: !sow && wpCnt(b, pen) ? "이유자돈" : FARM.stageOf[b] || "모돈",
      pen: pen || "",
      sow: sow || "",
      n: 1
    });
    I.warn = null;
    I.dk = 1;
    inMark();
    render();
    window.scrollTo(0, 0);
  },
  deadBack: () => {
    if (!inLeave()) return;
    const I = ui.in;
    Object.assign(I.fv, { ...defaults("폐사"), barn: I.fv.barn, stage: FARM.stageOf[I.fv.barn] || "모돈" });
    I.fv.pen = I.fv.sow = I.fv.photo = "";
    I.warn = null;
    I.dk = 0;
    inMark();
    render();
  }
});
