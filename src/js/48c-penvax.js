/* ================= 방별 백신 (대표 요청 2027-01-01) =================
   돈군(분만 주)을 몰라도 방만 눌러 기록: 돈사 → 백신(여러 개) → 방(여러 개) → 저장. 입력 ‘돈군백신’을 여는 모든 버튼이 이 화면으로 옴(openInput 30)
   기록 = 종류 ‘돈군백신’ {barn, pens:[방], vax, prod} · 그 방의 돈군을 알면 {batch, n} 도 넣어 돈군 백신 일정(bVax)에 더함
   방의 백신 이력 penHist = 마지막으로 비운 뒤(state.penFrom["돈사|방"] = {at, past}) 기록 + 옮겨 올 때 가져온 이력(past) */
const penLive = (b, id) => {
  const k = penBatch(b, id);
  return k ? liveBatches().find(x => x.k === k) : null;
};
function penHist(b, id) {
  const c = (state.penFrom || {})[b + "|" + id],
    x = penLive(b, id),
    seen = new Set();
  return [
    ...((c && c.past) || []),
    ...recsOf("돈군백신")
      .filter(r =>
        r.data.pens
          ? r.data.barn === b && r.data.pens.includes(id) && (!c || r.createdAt > c.at)
          : x && r.data.batch === x.k
      )
      .map(r => ({ vax: r.data.vax, day: r.workDate }))
  ]
    .filter(h => !seen.has(h.vax + h.day) && seen.add(h.vax + h.day))
    .sort((a, z) => (a.day < z.day ? -1 : 1));
}
// 이 돈군에 몇 두로 셀지: 방 두수를 다 알면 그 합, 모르면 돈군 두수를 방 수로 나눔
function pvHeads(x, p, keys) {
  const N = state.penN || {};
  if (keys.every(k => N[k])) return keys.reduce((s, k) => s + N[k], 0);
  const all = new Set(Object.keys(state.penOf || {}).filter(k => state.penOf[k] === x.k));
  keys.forEach(k => all.add(k));
  return Math.round((bVax(x, p).need * keys.length) / all.size);
}
function vPenVax() {
  const W = ui.pv || (ui.pv = { b: "자돈사", vax: [], sel: [], date: TODAY }),
    P = pensOf(W.b),
    H = {};
  P.forEach(p => (H[p.id] = penHist(W.b, p.id)));
  const done = id => W.vax.length && W.vax.every(v => H[id].some(h => h.vax === v)),
    mv = W.mv && W.mv.split("|");
  let h = `<div class="pagehd"><button class="back" type="button" data-a="tab" data-v="${W.back || "batch"}">‹ ${t("이전")}</button><h2>${t("방별 백신")}</h2></div>`;
  if (mv)
    h += `<div class="banner warn-b"><b>${esc(t(mv[0]))} ${mv[1]}${t("방")}</b><span>${t("옮겨 갈 방을 누르세요")} · <button type="button" class="sbtn" data-a="pvMove" data-v="">${t("취소")}</button></span></div>`;
  else if (W.batch)
    h += `<div class="banner info"><span><b>${esc(bName(W.batch))}</b> · ${t("이 돈군이 있는 방을 누르세요")}</span></div>`;
  h += `<div class="chips">${PEN_BARNS()
    .map(
      b =>
        `<button type="button" class="chip ${b === W.b ? "on" : ""}" data-a="pvBarn" data-v="${esc(b)}">${esc(t(b))}</button>`
    )
    .join("")}</div>`;
  if (!mv)
    h += `<div class="sec-t">${t("어떤 백신인가요?")}</div><div class="chips pv-vx">${state.cfg.prog
      .map(
        p =>
          `<button type="button" class="chip ${W.vax.includes(p.name) ? "on" : ""}" data-a="pvVax" data-v="${esc(p.name)}">${esc(t(p.name))}</button>`
      )
      .join(
        ""
      )}</div><div class="sec-t">${t("맞은 방을 모두 누르세요")} <button type="button" data-a="pvAll">${t(W.sel.length === P.length ? "모두 지우기" : "모든 방")}</button></div>`;
  h += penList(
    W.b,
    "pvTap",
    p => ({
      cls: (W.sel.includes(p.id) ? "sel" : "") + (done(p.id) ? " vx" : ""),
      txt: W.sel.includes(p.id) ? "✓" : done(p.id) ? `✓ ${t("맞음")}` : ""
    }),
    `<b class="pn-n">${esc(t(W.b))}</b><div class="sow-meta">${t("방을 누르세요")}</div>`
  );
  if (!mv)
    h += `<div class="row2" style="margin-top:10px"><label class="sow-meta" for="pvDate">${t("놓은 날")}</label><input type="date" id="pvDate" value="${W.date}" max="${TODAY}"></div>
    <button class="save" type="button" data-a="pvSave" ${W.vax.length && W.sel.length ? "" : "disabled"}>${!W.vax.length ? t("백신을 고르세요") : !W.sel.length ? t("방을 누르세요") : `${t("방")} ${W.sel.length}${t("개")} · ${t("저장")}`}</button>`;
  h += `<div class="sec-t">${esc(t(W.b))} · ${t("방마다 맞은 백신")}</div><div class="panel">${P.map(p => {
    const k = `${esc(W.b)}|${p.id}`;
    return `<div class="setrow"><span data-a="penTap" data-v="${k}" role="button" tabindex="0"><b>${p.id}${t("방")}</b> <small class="sow-meta">${penInfo(W.b, p.id) || t("주령 모름")}</small><br>${H[p.id].length ? H[p.id].map(v => `<span class="sd done">${esc(t(v.vax))} ${kDate(v.day)}</span>`).join(" ") : `<small class="sow-meta">${t("맞은 기록 없음")}</small>`}</span>${H[p.id].length || penWeeks(W.b, p.id) != null ? `<span class="pv-b"><button type="button" class="sbtn" data-a="pvMove" data-v="${k}">${t("옮기기")}</button><button type="button" class="sbtn" data-a="pvClear" data-v="${k}">${t("비우기")}</button></span>` : ""}</div>`;
  }).join(
    ""
  )}</div><div class="note">${t("돼지가 다른 방으로 가면 [옮기기](맞은 백신도 따라감), 방이 비면 [비우기]를 누르세요.")}</div>`;
  return h;
}
function penEmpty(k, past) {
  (state.penFrom = state.penFrom || {})[k] = { at: new Date().toISOString(), past: past || [] };
  if (state.penOf) delete state.penOf[k];
  if (state.penN) delete state.penN[k];
  if (state.penAge) delete state.penAge[k];
}
Object.assign(A, {
  pvOpen: (v, o = {}) => {
    const x = o.batch && liveBatches().find(y => y.k === o.batch),
      plan = x && stagePlan(bAge(x)),
      b = PEN_BARNS().includes(plan) ? plan : "자돈사";
    ui.pv = {
      b,
      vax: o.vax ? [o.vax] : [],
      sel: x
        ? pensOf(b)
            .map(p => p.id)
            .filter(id => penBatch(b, id) === x.k)
        : [],
      batch: x ? x.k : null,
      date: o.date || TODAY,
      back: ["penvax", "input"].includes(tab) ? "batch" : tab
    };
    closeSheet();
    go("penvax");
  },
  pvBarn: v => {
    Object.assign(ui.pv, { b: v, sel: [] });
    keepScroll(render);
  },
  pvVax: v => {
    const W = ui.pv;
    W.vax = W.vax.includes(v) ? W.vax.filter(x => x !== v) : [...W.vax, v];
    keepScroll(render);
  },
  pvAll: () => {
    const W = ui.pv,
      P = pensOf(W.b).map(p => p.id);
    W.sel = W.sel.length === P.length ? [] : P;
    keepScroll(render);
  },
  pvTap: v => {
    const W = ui.pv,
      id = v.split("|")[1];
    if (!W.mv) {
      W.sel = W.sel.includes(id) ? W.sel.filter(x => x !== id) : [...W.sel, id];
      return keepScroll(render);
    }
    if (v === W.mv) return toast(t("같은 방입니다"));
    const [fb, fid] = W.mv.split("|");
    if (
      (penLive(W.b, id) || penHist(W.b, id).length) &&
      !confirm(`${t(W.b)} ${id}${t("방")}: ${t("전에 있던 돼지 기록이 있습니다. 그 돼지는 나갔나요?")}`)
    )
      return;
    const past = penHist(fb, fid),
      k = penBatch(fb, fid),
      n = (state.penN || {})[W.mv],
      a = (state.penAge || {})[W.mv];
    penEmpty(v, past);
    if (k) (state.penOf = state.penOf || {})[v] = k;
    if (n) (state.penN = state.penN || {})[v] = n;
    if (a) (state.penAge = state.penAge || {})[v] = a;
    penEmpty(W.mv);
    W.mv = null;
    save();
    keepScroll(render);
    toast(`${t(fb)} ${fid}${t("방")} → ${t(W.b)} ${id}${t("방")} ${t("저장했습니다")}`);
  },
  pvMove: v => {
    ui.pv.mv = v || null;
    ui.pv.sel = [];
    render();
    window.scrollTo(0, 0);
  },
  pvClear: v => {
    const [b, id] = v.split("|");
    if (!confirm(`${t(b)} ${id}${t("방")}: ${t("돼지가 모두 나갔나요? 이 방의 백신 표시를 비웁니다.")}`)) return;
    penEmpty(v);
    save();
    closeSheet();
    keepScroll(render);
  },
  pvSave: () => {
    const W = ui.pv,
      date = ($("#pvDate") || {}).value || W.date,
      pens = [...W.sel].sort((a, z) => a - z);
    if (!W.vax.length || !pens.length) return;
    if (date > TODAY) return toast(t("앞날은 넣을 수 없습니다"));
    if (
      pens.some(id => penHist(W.b, id).some(h => W.vax.includes(h.vax))) &&
      !confirm(t("이미 맞은 방이 있습니다. 한 번 더 기록할까요?"))
    )
      return;
    // 할 일의 돈군에서 들어왔으면: 돈군을 모르던 방 = 이 돈군
    if (W.batch)
      pens.forEach(id => {
        if (penLive(W.b, id)) return;
        (state.penOf = state.penOf || {})[W.b + "|" + id] = W.batch;
        if (state.penAge) delete state.penAge[W.b + "|" + id];
      });
    const G = {};
    pens.forEach(id => {
      const x = penLive(W.b, id);
      (G[x ? x.k : ""] = G[x ? x.k : ""] || []).push(id);
    });
    const ids = [];
    W.vax.forEach(name => {
      const p = state.cfg.prog.find(x => x.name === name);
      Object.keys(G).forEach(k => {
        const x = k && liveBatches().find(y => y.k === k),
          d = { batch: "", barn: W.b, pens: G[k], vax: name, prod: p.prod };
        if (x)
          Object.assign(d, {
            batch: k,
            n: pvHeads(
              x,
              p,
              G[k].map(id => W.b + "|" + id)
            )
          });
        ids.push(addRecord("돈군백신", date, d).id);
      });
    });
    W.sel = [];
    W.batch = null;
    keepScroll(render);
    undoToast(`${t(W.b)} ${pens.join("·")}${t("방")} ${W.vax.map(t).join(", ")} ${t("저장했습니다")}`, ids);
  }
});
