/* ===== 돈군 돈사 배치도 (인큐베이터·자돈사·육성비육사, FARM.pens 05) =====
   대표 그림(2026-11-01)을 앱이 직접 그림. 방 = 돈군이 들어가는 칸. 방에 든 돈군 = state.penOf["돈사|방"] = 돈군 키
   배치도 탭에서 모돈 돈사와 같은 칩으로 고름 · act 를 주면 방을 눌러 고르기(돈군 추가) */
const PEN_BARNS = () => Object.keys(FARM.pens || {});
function pensOf(b) {
  const L = FARM.pens[b],
    P = [];
  if (!L) return P;
  L.rows.forEach(r => {
    for (let k = 0; k < r.n; k++)
      P.push({
        id: String((r.n1 || 1) + k),
        row: r.id,
        x: r.v ? r.x : r.x + k * r.pw,
        y: r.v ? r.y + (r.from === "bottom" ? r.n - 1 - k : k) * r.ph : r.y,
        w: r.pw,
        h: r.ph
      });
  });
  return P;
}
// 방에 든 돼지 주령: 돈군을 알면 돈군 주령, 모르면 직접 넣은 주령(state.penAge["돈사|방"].born 에서 계산 → 매주 저절로 올라감)
function penWeeks(b, id) {
  const x = penLive(b, id),
    a = (state.penAge || {})[b + "|" + id];
  return x ? bAge(x) : a ? Math.max(0, Math.floor(diff(a.born, TODAY) / 7)) : null;
}
function penInfo(b, id) {
  const w = penWeeks(b, id),
    n = penCnt(b, id);
  return [w != null ? w + t("주령") : "", n ? n + t("두") : ""].filter(Boolean).join(" · ");
}
const penBatch = (b, id) => (state.penOf || {})[b + "|" + id] || "";
// 지금 두수 = 넣은 두수 − 그 뒤 이 방 폐사(62b)
const penCnt = (b, id) => {
  const n = (state.penN || {})[b + "|" + id] || 0,
    at = (state.penNAt || {})[b + "|" + id] || "";
  return n ? Math.max(0, n - sumN(penDead(b, id).filter(r => r.createdAt > at))) : 0;
};
// 태어난 날: 돈군을 알면 그 돈군이 태어난 주, 모르면 넣은 주령으로 셈(쯤)
function penBorn(b, id) {
  const x = penLive(b, id),
    a = (state.penAge || {})[b + "|" + id];
  return x ? `${kDate(x.k)}~` : a ? `${kDate(a.born)} ${t("쯤")}` : "";
}
// 방 목록(대표 2027-01-01 ‘교배사·임신사·분만사처럼’): 실제 자리대로 왼쪽·오른쪽 줄, 방 = 큰 버튼(주령·두수·태어난 날·맞은 백신), 오른쪽 위에 작은 배치도
// act = 누르면 할 일(기본 penTap) · mark(방) = {cls, txt} 방 색·맨 윗줄 글씨(방별 백신 48c) · top = 작은 배치도 옆에 놓을 글
function penList(b, act, mark, top) {
  const C = rowColumns(b),
    L = bmLay(b),
    T = bmTurn(L),
    // 통로는 그림에서 실제로 비어 있는 자리(왼쪽 끝·줄 사이·오른쪽 끝)에만, 입구 표시도 그 통로에
    X = C.map(c => [c.S[0].q.x, c.S[0].q.x + c.S[0].q.w]),
    aisle = (a, z) => {
      if (z - a < 0.5) return "";
      const D = T.doors.filter(d => d[0] >= a && d[0] <= z),
        up = D.some(d => d[1] < T.H / 2),
        dn = D.some(d => d[1] > T.H / 2);
      return `<div class="bl-aisle">${up ? `<i>▼<br>${t("입구")}</i>` : "<i></i>"}<span>${t("통로")}</span>${dn ? `<i>${t("입구")}<br>▲</i>` : "<i></i>"}</div>`;
    },
    cell = x => {
      const w = penWeeks(b, x.id),
        n = penCnt(b, x.id),
        k = penLive(b, x.id),
        bd = penBorn(b, x.id),
        H = penHist(b, x.id),
        V = [...new Map(H.map(h => [h.vax, h.day]))], // 같은 백신은 마지막 날만
        m = mark ? mark(x) : null,
        full = w != null || n || H.length;
      return `<button type="button" class="pn ${full ? "on" : ""} ${(m && m.cls) || ""}" data-a="${act || "penTap"}" data-v="${esc(b)}|${x.id}"><span class="pn-t"><i>${x.id}${t("방")}</i>${m && m.txt ? `<em>${m.txt}</em>` : k ? `<em>${esc(bName(k.k).replace(" 돈군", ""))}</em>` : ""}</span>${
        full
          ? `${w != null || n ? `<b>${w != null ? `${w}<small>${t("주령")}</small>` : ""}${n ? ` ${n}<small>${t("두")}</small>` : ""}</b>` : ""}${bd ? `<span class="pn-b">${t("출생")} ${bd}</span>` : ""}${w == null || !n ? `<span class="pn-b">${t(w == null && !n ? "주령·두수 모름" : n ? "주령 모름" : "두수 모름")}</span>` : ""}<span class="pn-v">${V.length ? V.map(([v, d]) => `<u>✓ ${esc(t(v))} ${sd(d)}</u>`).join("") : `<s>${t("맞은 백신 없음")}</s>`}</span>`
          : `<span class="pn-b">${t("정보 없음")}</span>`
      }</button>`;
    };
  return `${bmFloat(b, act || "")}<div class="bl-room pn-top">${top || ""}</div><div class="bl pn-l">${C.map(
    (c, i) =>
      `${aisle(i ? X[i - 1][1] : 0, X[i][0])}<div class="bl-col${C.length > 1 ? " two" : ""}">${C.length > 1 ? `<div class="bl-h"><b>${t(i ? "오른쪽" : "왼쪽")}</b></div>` : ""}${c.S.map(cell).join("")}</div>`
  ).join("")}${aisle(X[X.length - 1][1], T.W)}</div>`;
}
// 배치도 탭에서 돈군 돈사를 고르면: 방 그림 + 이 돈사에 있는 돈군(주령으로 계산) 목록
function vPenMap(b) {
  const Bs = barnBatches(b),
    P = pensOf(b),
    n = P.reduce((a, p) => a + penCnt(b, p.id), 0) || Bs.reduce((a, x) => a + bHeads(x, bAge(x)), 0);
  return penList(
    b,
    "",
    null,
    `<b class="pn-n">${n}${t("두")} <small>/ ${P.length}${t("방")}</small></b><div class="sow-meta">${t("방당")} ${FARM.pens[b].head}${t("두")} ${t("기준")}</div>${ROOKIE ? "" : `<div class="sow-meta">${t("방을 누르면 자세히 보고 고칩니다.")}</div>`}`
  );
}
Object.assign(A, {
  penTap: v => {
    const [b, id] = v.split("|"),
      x = penLive(b, id),
      w = penWeeks(b, id),
      H = penHist(b, id),
      step = (k, l, val) =>
        `<div class="setrow"><span><b>${t(l)}</b></span><div class="stepper"><button type="button" data-a="vxN" data-v="-1" aria-label="${t("줄이기")}">−</button><input type="number" inputmode="numeric" min="0" id="${k}" value="${val ?? ""}" placeholder="?" aria-label="${t(l)}"><button type="button" data-a="vxN" data-v="1" aria-label="${t("늘리기")}">+</button></div></div>`;
    $("#sheetRoot").innerHTML =
      `<div class="scrim" data-a="scrim"><div class="sheet"><div class="sh-hd"><h2>${esc(t(b))} ${id}${t("방")}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd"><div class="pen-big">${w != null ? `${w}${t("주령")}` : t("주령 모름")}</div>${x ? (ROOKIE ? `<div class="sow-meta">${esc(bLbl(x.k))}</div>` : batchCard(x)) : `<div class="sow-meta">${t("아직 돈군이 정해지지 않은 방")}</div>`}
      ${penDeadBox(b, id)}<div class="sec-t">${t("맞은 백신")}</div><div>${H.length ? H.map(h => `<span class="sd done">${esc(t(h.vax))} ${kDate(h.day)}</span>`).join(" ") : `<small class="sow-meta">${t("맞은 기록 없음")}</small>`}</div>${
        ROOKIE || !penMine(v)
          ? ""
          : `<div class="panel" style="margin-top:14px">${step("pnW", "주령", w)}${step("pnN", "두수", penCnt(b, id) || "")}</div><button class="save" type="button" data-a="penSave" data-v="${esc(v)}">${t("저장")}</button><div class="acts"><button class="act" type="button" data-a="penVax" data-v="${esc(v)}">${t("백신 기록")}</button>${w != null || H.length ? `<button class="act" type="button" data-a="penMove" data-v="${esc(v)}">${t("옮기기")}</button><button class="act" type="button" data-a="pvClear" data-v="${esc(v)}">${t("비우기")}</button>` : ""}</div>`
      }</div></div></div>`;
    pcMark(v);
  },
  // 같은 주령의 돈군이 있으면 그 돈군 방으로 묶음(돈군 카드에 방 번호 표시), 없으면 주령만 기억
  penSave: v => {
    const W = $("#pnW").value,
      N = +$("#pnN").value || 0,
      w = +W;
    if (W === "" || !(w >= 0 && w <= 40)) return toast(t("주령을 넣어 주세요"));
    const [b, id] = v.split("|");
    if (w !== penWeeks(b, id)) {
      const x = liveBatches().find(y => bAge(y) === w);
      if (x) (state.penOf = state.penOf || {})[v] = x.k;
      else if (state.penOf) delete state.penOf[v];
      (state.penAge = state.penAge || {})[v] = { born: addDays(TODAY, -7 * w), at: TODAY };
    }
    if (!can("admin"))
      ((state.penAge = state.penAge || {})[v] = state.penAge[v] || { born: addDays(TODAY, -7 * w), at: TODAY }).by = ME;
    if (N !== penCnt(b, id)) setPenN(v, N);
    save();
    closeSheet();
    keepScroll(render);
    toast(`${t(b)} ${id}${t("방")} · ${penInfo(b, id)} ${t("저장했습니다")}`);
  },
  penVax: v => {
    const [b, id] = v.split("|");
    A.pvOpen("");
    Object.assign(ui.pv, { b, sel: [id] });
    render();
  },
  penMove: v => {
    A.pvOpen("");
    Object.assign(ui.pv, { b: v.split("|")[0] });
    A.pvMove(v);
  }
});
