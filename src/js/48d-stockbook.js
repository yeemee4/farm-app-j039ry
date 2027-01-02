/* ================= 약품·재고 = 재고 입출고 표 하나 (대표 2027-01-01 ‘중복되는 탭이 많다’: 약품·재고 카드 목록·백신 재고 메뉴를 여기로 합침) =================
   한 표에서 그날 들어온 것(＋)·쓴 것(−)을 바로 넣고, 지금 수량과 부족분(적정 재고 − 지금)을 봄. 백신 제품도 같이 나옴(넣기는 대표만)
   저장 = ‘재고’ 기록: ＋ 입고 · − 사용 · 수량을 한 번도 안 넣은 품목은 실사(지금 있는 수량). ‘재고’ 입력을 여는 버튼이 여기로 옴(openInput 30) */
const skP = () => (ui.sk = ui.sk || { d: {}, date: TODAY }); // d = 아직 저장 안 한 ＋− {품목 id: 수}
const skCan = it => !it.per || vxAdm();
const SK_CATS = ["백신", ...CATS.filter(c => c !== "백신")];
// 표에 나오는 품목: 실제 백신 제품이 있으면 수량 없는 병종 이름 품목은 숨김(약품·재고와 같은 규칙)
const skItems = () =>
  state.items
    .filter(it => !it.hidden)
    .map(it => ({ it, q: stockOf(it).qty }))
    .filter(x => x.it.per || !(x.it.cat === "백신" && x.q === null && vxProds().length));
const skLack = (it, q) => (it.par > 0 && q !== null ? Math.max(0, Math.round((it.par - q) * 10) / 10) : 0);
function skDay(it, date) {
  let a = 0,
    b = 0,
    c = null;
  stockRecs(it)
    .filter(r => r.workDate === date)
    .forEach(r => {
      if (r.type === "재고" && r.data.mode === "실사") return (c = r.data.qty);
      const d = delta(r);
      if (d > 0) a += d;
      else b -= d;
    });
  return [c !== null ? `${t("실사")} ${c}` : "", a ? `+${a}` : "", b ? `−${b}` : ""].filter(Boolean).join(" ");
}
function vStockBook() {
  const P = skP(),
    cf = ui.drugCat || "전체",
    so = semenOrder(),
    adm = can("admin"),
    all = skItems(),
    low = all.filter(x => skLack(x.it, x.q) > 0),
    cats = SK_CATS.filter(c => all.some(x => x.it.cat === c)),
    n = Object.keys(P.d).length;
  let h = `<div class="pagehd"><h2>${t("약품·재고")}</h2></div>${isPC() ? "" : "\n    "}<div class="chips">${[
    "전체",
    "부족",
    ...cats,
    "사료"
  ]
    .map(
      c =>
        `<button type="button" class="chip ${cf === c ? "on" : ""}" data-a="drugCat" data-v="${c}">${t(c)}${c === "부족" ? ` ${low.length}` : ""}</button>`
    )
    .join("")}</div>`;
  if (cf === "사료") return h + vFeedBins() + vFeedPanel() + vFeedDev() + vFeedPlan();
  if (so.order && ["전체", "정액"].includes(cf))
    h += `<div class="banner"><b>${t("정액 주문")}</b><span>${semenWhen(so)} × ${state.cfg.semenPerSow}${FARM.semen.unit} = ${so.doses}${FARM.semen.unit} · ${t("재고")} ${so.stock}${FARM.semen.unit} → <b>${so.order}${FARM.semen.unit}</b> ${FARM.semen.deadline}${t("까지")}</span></div>`;
  h += `<div class="row2"><label class="sow-meta" for="skDate">${t("날짜")}</label><input type="date" id="skDate" value="${P.date}" max="${TODAY}"></div>
    <div class="note">${t("들어온 것은 ＋, 쓴 것은 −를 누르세요. 많으면 ＋나 −를 한 번 누르고 숫자를 고치면 됩니다.")}</div>`;
  const row = ({ it, q }) => {
    const v = P.d[it.id],
      lack = skLack(it, q),
      day = skDay(it, P.date),
      nm = it.per ? `<b>${esc(tn(it.grp))}</b><small>${esc(tn(it.name))}</small>` : `<b>${esc(tn(it.name))}</b>`,
      u = esc(t(it.unit));
    return `<tr><td>${nm}${day ? `<small class="sk-day">${day}</small>` : ""}</td>
      <td>${q === null ? `<span class="sow-meta">${t("모름")}</span>` : `<b>${q}</b><small>${u}</small>`}</td>
      <td>${adm ? `<button type="button" class="sk-par" data-a="skPar" data-v="${it.id}" aria-label="${t("적정 재고")}">` : ""}${lack ? `<b class="sk-low">${lack}</b>` : it.par > 0 && q !== null ? t("충분") : "–"}${adm ? "</button>" : ""}</td>
      <td>${
        skCan(it)
          ? `<div class="sk-st"><button type="button" data-a="skN" data-v="-1" data-k="${it.id}" aria-label="${t("사용")}" ${q === null ? "disabled" : ""}>−</button><input type="text" inputmode="numeric" data-skn="${it.id}" value="${(ui.skRaw || {})[it.id] ? ui.skRaw[it.id] + " ?" : skTxt(v)}" placeholder="0" class="${(ui.skRaw || {})[it.id] ? "ask" : v ? (v > 0 ? "in" : "out") : ""}" aria-label="${esc(it.name)} ${t("수량")}"><button type="button" data-a="skN" data-v="1" data-k="${it.id}" aria-label="${t("입고")}">+</button></div>`
          : `<span class="sow-meta">${t("대표")}</span>`
      }</td></tr>${
        ui.itemEdit === it.id
          ? `<tr><td colspan="4"><div class="setrow"><span>${t("적정 재고")} <small class="sow-meta">${t("이보다 적으면 부족")}</small></span><div class="row2"><input type="number" inputmode="numeric" min="0" id="skParN" value="${it.par || 0}" aria-label="${t("적정 재고")}"><button class="act pri" type="button" data-a="skParSave" data-v="${it.id}">${t("저장")}</button></div></div>${it.cat === "항생제" ? `<div class="setrow"><span>${t("휴약기간 (일)")}</span><div class="stepper"><button type="button" data-a="wdStep" data-k="${it.id}" data-v="-1" aria-label="${t("줄이기")}">−</button><input type="number" value="${it.withdraw || 0}" readonly aria-label="${t("휴약기간 (일)")}"><button type="button" data-a="wdStep" data-k="${it.id}" data-v="1" aria-label="${t("늘리기")}">+</button></div></div>` : ""}<div class="acts"><button class="act bad" type="button" data-a="itemHide" data-v="${it.id}">${t("목록에서 숨기기")}</button></div></td></tr>`
          : ""
      }`;
  };
  h += `<div class="sk-w"><table class="sk"><thead><tr><th>${t("품목")}</th><th>${t("지금")}</th><th>${t("부족")}</th><th>${t("쓴 것 − / ＋ 들어온 것")}</th></tr></thead><tbody>`;
  cats
    .filter(c => ["전체", "부족", c].includes(cf))
    .forEach(c => {
      const L = (cf === "부족" ? low : all).filter(x => x.it.cat === c);
      if (L.length)
        h += `<tr class="sk-c"><td colspan="4">${t(c)}${c === "백신" ? ` <button type="button" class="linkbtn" data-a="vxOpen" data-v="">${t("유효기한 · 병 사진 · 실사")} ›</button>` : ""}</td></tr>${L.map(row).join("")}`;
    });
  h += `</tbody></table></div>`;
  if (cf === "부족" && !low.length) h += `<div class="empty">${t("부족한 품목이 없습니다.")}</div>`;
  if (adm) h += `<div class="note">${t("‘부족’ 칸을 누르면 적정 재고를 정하거나 품목을 숨길 수 있습니다.")}</div>`;
  h += ui.newItem
    ? `<div class="panel"><h3 style="margin:0">품목 추가</h3><div class="f"><label for="niName">품목 이름</label><input type="text" id="niName" placeholder="예: 플로르페니콜 음수제" value="${esc(ui.newItem.name || "")}"></div>
    <div class="f"><span class="lb">구분</span><div class="chipwrap">${CATS.map(c => `<button type="button" class="chip wrap ${ui.newItem.cat === c ? "on" : ""}" data-a="niCat" data-v="${c}">${c}</button>`).join("")}</div></div>
    <div class="row2"><div class="f" style="flex:1"><label for="niUnit">단위</label><input type="text" id="niUnit" value="${ui.newItem.unit}" placeholder="병, kg, L"></div><div class="f" style="flex:1"><label for="niPar">적정 재고</label><input type="number" id="niPar" value="10" inputmode="numeric"></div></div>
    <div class="acts"><button class="act pri" type="button" data-a="niSave">추가</button><button class="act" type="button" data-a="niCancel">취소</button></div></div>`
    : can("admin")
      ? `<button class="act" type="button" data-a="niOpen" style="justify-self:start">+ 품목 추가</button>`
      : "";
  return (
    h + `<button class="save" type="button" id="skSave" data-a="skSave" ${n ? "" : "disabled"}>${skSaveTxt(n)}</button>`
  );
}
function openStock(opt) {
  const it = opt.item && itemById(opt.item);
  skP().date = opt.date || TODAY;
  ui.drugCat = it ? it.cat : "전체";
  closeSheet();
  go("drug");
}
const skSet = (id, n) => (n ? (skP().d[id] = n) : delete skP().d[id]);
document.addEventListener("change", e => {
  const d = e.target.dataset || {};
  if (e.target.id === "skDate") {
    skP().date = vxDay(e.target.value) && e.target.value <= TODAY ? e.target.value : TODAY;
    keepScroll(render);
  }
});
// 숫자 칸: 누르면 비워서 바로 새 수를 쓰고, 나갈 때 누른 부호(＋−)를 그대로 붙임. 화면을 다시 그리지 않아 바로 이어 누른 [저장]이 먹힘
const skTxt = v => (v ? (v > 0 ? "+" : "−") + Math.abs(v) : "");
const skSaveTxt = n => (n ? `${n}${t("개 품목")} ${t("저장")}` : t("＋ − 를 눌러 주세요"));
document.addEventListener("focusin", e => {
  if (e.target.dataset && e.target.dataset.skn) e.target.value = "";
});
document.addEventListener("focusout", e => {
  const el = e.target,
    id = el.dataset && el.dataset.skn;
  if (!id) return;
  const n = Math.abs(parseFloat(el.value.replace(/[^\d.]/g, "")));
  const R = (ui.skRaw = ui.skRaw || {});
  // 숫자만 치고 ＋ − 를 안 눌렀으면 들어온 것인지 쓴 것인지 모름 → 저장 안 하고 ＋ − 를 누르게 함(한 번도 안 센 품목은 지금 수량이라 그대로)
  if (!isNaN(n) && n && !skP().d[id] && stockOf(itemById(id)).qty !== null) {
    R[id] = n;
    el.value = n + " ?";
    el.className = "ask";
    return toast(t("쓴 것은 − , 들어온 것은 + 를 눌러 주세요"));
  }
  if (!isNaN(n)) skSet(id, skP().d[id] < 0 ? -n : n);
  const v = skP().d[id] || 0,
    b = $("#skSave"),
    c = Object.keys(skP().d).length;
  el.value = skTxt(v);
  el.className = v ? (v > 0 ? "in" : "out") : "";
  if (b) {
    b.disabled = !c;
    b.textContent = skSaveTxt(c);
  }
});
Object.assign(A, {
  skN: (v, el) => {
    const id = el.dataset.k;
    const raw = (ui.skRaw || {})[id];
    if (raw) {
      delete ui.skRaw[id];
      skSet(id, raw * Number(v));
    } else skSet(id, (skP().d[id] || 0) + Number(v));
    keepScroll(render);
  },
  skPar: v => {
    if (!can("admin")) return;
    ui.itemEdit = ui.itemEdit === v ? null : v;
    keepScroll(render);
  },
  skParSave: v => {
    if (!can("admin")) return;
    itemById(v).par = Math.max(0, +$("#skParN").value || 0);
    ui.itemEdit = null;
    save();
    keepScroll(render);
    toast(t("저장했습니다"));
  },
  skSave: () => {
    if (Object.keys(ui.skRaw || {}).length) return toast(t("쓴 것은 − , 들어온 것은 + 를 눌러 주세요"));
    const P = skP(),
      L = Object.entries(P.d)
        .map(([id, n]) => ({ it: itemById(id), n }))
        .filter(x => x.it && skCan(x.it)),
      over = L.find(x => x.n < 0 && -x.n > (stockOf(x.it).qty || 0));
    if (!L.length) return;
    if (over) return toast(`${over.it.name}: ${t("남은 수량보다 많습니다")} (${stockOf(over.it).qty || 0})`);
    const ids = L.map(({ it, n }) => {
      const mode = stockOf(it).qty === null ? "실사" : n > 0 ? "입고" : "사용";
      return addRecord("재고", P.date, { item: it.id, mode, qty: Math.abs(n) }).id;
    });
    P.d = {};
    keepScroll(render);
    undoToast(`${L.length}${t("개 품목")} ${t("저장했습니다")}`, ids);
  }
});
