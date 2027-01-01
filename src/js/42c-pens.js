/* ===== 돈군 돈사 배치도 (인큐베이터·자돈사·육성비육사, FARM.pens 05) =====
   대표 그림(2026-11-01)을 앱이 직접 그림. 방 = 돈군이 들어가는 칸. 방에 든 돈군 = state.penOf["돈사|방"] = 돈군 키
   배치도 탭에서 모돈 돈사와 같은 칩으로 고름 · act 를 주면 방을 눌러 고르기(돈군 추가) */
const PEN_BARNS = () => Object.keys(FARM.pens || {});
// 배율: 처음엔 휴대폰 폭에 맞춤, ＋－ 로 키움(ui.penZ = 맞춤의 몇 배)
const penZ = b => fitZ(FARM.pens[b]) * (ui.penZ || 1);
function pensOf(b) {
  const L = FARM.pens[b],
    P = [];
  if (!L) return P;
  L.rows.forEach(r => {
    for (let k = 0; k < r.n; k++)
      P.push({
        id: String((r.n1 || 1) + k),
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
    n = (state.penN || {})[b + "|" + id];
  return [w != null ? w + t("주령") : "", n ? n + t("두") : ""].filter(Boolean).join(" · ");
}
const penBatch = (b, id) => (state.penOf || {})[b + "|" + id] || "";
function vPenSvg(b, z, act, mark) {
  // mark(방) = {cls, txt}: 방 색·아래 글씨를 바꿔 그림(방별 백신 48c)
  const L = FARM.pens[b],
    M = v => v * z;
  const mg = Math.max(1, 44 / z); // 둘레 여백(m): 입구 글자가 잘리지 않게
  let g = `<svg viewBox="${-mg * z} ${-mg * z} ${M(L.w + 2 * mg)} ${M(L.h + 2 * mg)}" width="${M(L.w + 2 * mg)}" class="bm-svg" role="img" aria-label="${esc(t(b))}"><rect x="0" y="0" width="${M(L.w)}" height="${M(L.h)}" class="bm-wall"/>`;
  (L.areas || []).forEach(
    a =>
      (g += `<rect x="${M(a.x)}" y="${M(a.y)}" width="${M(a.w)}" height="${M(a.h)}" class="bm-aisle"/>${a.l ? `<text x="${M(a.x + a.w / 2)}" y="${M(a.y + a.h / 2) + 4}" class="bm-al">${esc(t(a.l))}</text>` : ""}`)
  );
  pensOf(b).forEach(p => {
    const cx = M(p.x + p.w / 2),
      cy = M(p.y + p.h / 2);
    const mk = mark ? mark(p) : null,
      lb = mk && mk.txt ? null : penLive(b, p.id), // 돈군을 알면 방 안에 돈군 이름도
      two = lb && M(p.h) >= 70,
      low =
        (mk && mk.txt) ||
        (lb && !two ? `${bName(lb.k).replace(" 돈군", "")} · ` : "") +
          (lb && !two ? penWeeks(b, p.id) + t("주령") : penInfo(b, p.id));
    g += `<g class="pen ${mk ? mk.cls : low ? "on" : ""}" data-a="${act || "penTap"}" data-v="${esc(b)}|${p.id}" role="button" tabindex="0"><rect x="${M(p.x) + 2}" y="${M(p.y) + 2}" width="${M(p.w) - 4}" height="${M(p.h) - 4}" rx="6"/><text x="${cx}" y="${cy - (two ? 16 : low ? 6 : -6)}" class="pen-no" style="font-size:${Math.round(Math.min(M(p.w), M(p.h)) * 0.32)}px">${p.id}${LANG === "ko" ? "방" : ""}</text>${two ? `<text x="${cx}" y="${cy - 1}" class="pen-in">${esc(bName(lb.k))}</text>` : ""}${low ? `<text x="${cx}" y="${cy + (two ? 13 : 16)}" class="pen-in">${esc(low)}</text>` : ""}</g>`;
  });
  return g + bmDoors(L, M, z, 0) + `</svg>`;
}
// 배치도 탭에서 돈군 돈사를 고르면: 방 그림 + 이 돈사에 있는 돈군(주령으로 계산) 목록
function vPenMap(b) {
  const z = penZ(b),
    Bs = barnBatches(b),
    hd = Bs.reduce((n, x) => n + bHeads(x, bAge(x)), 0),
    P = pensOf(b);
  return `${ROOKIE ? "" : `<div class="note">${t("방을 누르면 주령·두수·맞은 백신을 보고 고칠 수 있습니다.")}</div>`}<div class="bm-head"><span>${P.length}${t("방")} · ${t("방당")} ${FARM.pens[b].head}${t("두")} ${t("기준")} · ${t("지금")} ${hd}${t("두")} (${Bs.map(x => esc(bName(x.k).replace(" 돈군", ""))).join(", ") || t("비어 있음")})</span><span class="bm-z"><button type="button" class="sbtn" data-a="penZoom" data-v="-0.8" aria-label="${t("축소")}">－</button><button type="button" class="sbtn" data-a="penZoom" data-v="0.8" aria-label="${t("확대")}">＋</button></span></div><div class="bm-wrap">${vPenSvg(b, z)}</div><div class="note">${t("방 번호는 대표님 그림 순서 · 방 크기(m)는 두수로 짐작한 값입니다.")}</div>`;
}
Object.assign(A, {
  penZoom: v => {
    ui.penZ = Math.max(1, Math.min(4, (ui.penZ || 1) + (+v > 0 ? 0.5 : -0.5)));
    render();
    bmCenter();
  },
  penTap: v => {
    const [b, id] = v.split("|"),
      x = penLive(b, id),
      w = penWeeks(b, id),
      H = penHist(b, id),
      step = (k, l, val) =>
        `<div class="setrow"><span><b>${t(l)}</b></span><div class="stepper"><button type="button" data-a="vxN" data-v="-1" aria-label="${t("줄이기")}">−</button><input type="number" inputmode="numeric" min="0" id="${k}" value="${val ?? ""}" placeholder="?" aria-label="${t(l)}"><button type="button" data-a="vxN" data-v="1" aria-label="${t("늘리기")}">+</button></div></div>`;
    $("#sheetRoot").innerHTML =
      `<div class="scrim" data-a="scrim"><div class="sheet"><div class="sh-hd"><h2>${esc(t(b))} ${id}${t("방")}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd"><div class="pen-big">${w != null ? `${w}${t("주령")}` : t("주령 모름")}</div>${x ? (ROOKIE ? `<div class="sow-meta">${esc(bName(x.k))}</div>` : batchCard(x)) : `<div class="sow-meta">${t("아직 돈군이 정해지지 않은 방")}</div>`}
      <div class="sec-t">${t("맞은 백신")}</div><div>${H.length ? H.map(h => `<span class="sd done">${esc(t(h.vax))} ${kDate(h.day)}</span>`).join(" ") : `<small class="sow-meta">${t("맞은 기록 없음")}</small>`}</div>${
        ROOKIE || !penMine(v)
          ? ""
          : `<div class="panel" style="margin-top:14px">${step("pnW", "주령", w)}${step("pnN", "두수", (state.penN || {})[v])}</div><button class="save" type="button" data-a="penSave" data-v="${esc(v)}">${t("저장")}</button><div class="acts"><button class="act" type="button" data-a="penVax" data-v="${esc(v)}">${t("백신 기록")}</button>${w != null || H.length ? `<button class="act" type="button" data-a="penMove" data-v="${esc(v)}">${t("옮기기")}</button><button class="act" type="button" data-a="pvClear" data-v="${esc(v)}">${t("비우기")}</button>` : ""}</div>`
      }</div></div></div>`;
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
    state.penN = state.penN || {};
    if (N) state.penN[v] = N;
    else delete state.penN[v];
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
