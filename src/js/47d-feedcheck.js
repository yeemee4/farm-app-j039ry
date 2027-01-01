/* ===== 사료 잔량 점검 (매일 오전 · 오늘 입력 [사료] · 할 일 '사료 잔량 점검') =====
   빈은 양쪽 게이지, 포대는 포대 수. 다 재면 다음 주문일·권장량을 바로 보여줌. 마감 시각 FARM.feed.checkBy (대표 설정) */
function feedCheckBy() {
  return state.feedCheckBy || FARM.feed.checkBy || "10:00";
}
function fcItems() {
  const T = feedTable(),
    bins = FARM.feed.bins.map((b, i) => ({ k: b.feed, i, bin: b })),
    bags = T.filter(x => x.bag).map(x => ({ k: x.f, bag: x.bag }));
  return [...bins, ...bags];
}
function fcToday(f) {
  return recsOf("사료")
    .filter(r => r.data.kind === f && r.workDate === TODAY && (r.data.mode === "빈 잔량" || r.data.mode === "잔량"))
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
}
function fcLeft() {
  return fcItems().filter(x => !fcToday(x.k));
}
function fcTodos() {
  if (REF !== TODAY) return [{ k: "feedchk", t: "사료 잔량 점검", items: [], act: null }];
  const late = nowHM() >= feedCheckBy();
  return [
    {
      k: "feedchk",
      t: "사료 잔량 점검",
      items: fcLeft().map(x => ({
        fc2: x,
        label: `${x.bin ? esc(tn(x.bin.name)) : t("포대")} · ${t("오전")} ${feedCheckBy()}${t("까지")}`,
        sev: late ? "bad" : "warn"
      })),
      act: null
    }
  ];
}
function vFeedCheck() {
  if (ui.fcIn && fcBoss()) return vFeedIn(); // 입고(47h)
  if (ui.fcPlan && fcBoss()) return vFeedPlanPage();
  const T = feedTable(),
    it = fcItems(),
    left = fcLeft().length,
    cb = feedCheckBy(),
    late = nowHM() >= cb && left;
  ui.bags = ui.bags || {};
  let h = `<div class="pagehd"><button class="back" type="button" data-a="tab" data-v="home">‹ ${t("홈")}</button><h2>${t("사료 잔량 점검")}</h2></div>`;
  h += `<div class="banner ${left ? (late ? "" : "warn-b") : "info"}"><b>${left ? `${t("남은")} ${left}` : t("오늘 점검 완료")}</b><span>${left ? `${t("오전")} ${cb}${t("까지")} · ${t("빈을 눌러 양쪽 높이를 맞추고 저장하세요")}` : fcBoss() ? (feedOrderToday().length ? t("아래 주문할 사료를 확인하세요") : "") : ""}</span></div>`;
  if (fcBoss())
    h += `<button class="act pri" type="button" data-a="fiOpen" data-v="1" style="width:100%;padding:15px;font-size:17px">🚚 ${t("사료 들어왔어요")}</button>`;
  const od = feedOrderToday();
  if (fcBoss() && (!left || od.some(o => o.short)))
    h += od.length
      ? `<div class="panel fc-order"><b>${t("오늘 주문할 사료")}</b>${od.map(o => `<div class="fc-o"><span>${esc(tn(o.f))} <small>${o.bin ? esc(tn(o.bin.name)) : t("포대")}</small></span><b>${o.bin ? o.qty.toLocaleString() + "kg" : o.qtyBags + t("포")}</b><small>${t("도착")} ${kDate(o.arrive)}${o.weekend ? ` · <span class="wkn">${t("주말 전 주문")}</span>` : ""}${o.short ? ` · <span class="late">⚠ ${o.short}${t("일 비게 됨")}</span>` : ""}</small></div>`).join("")}${od.filter(o => o.bin).length > 1 ? `<div class="fc-sum">${t("벌크 합계")} ${(od.filter(o => o.bin).reduce((s2, o) => s2 + o.qty, 0) / 1000).toFixed(1)}t · ${t("한 차로 주문")}</div>` : ""}</div>`
      : `<div class="banner info"><b>${t("오늘 주문 없음")}</b><span>${t("다음 주문은 아래 ‘주문 계획’에서 보세요")}</span></div>`;
  h += `<div class="sec-t">${t("사료 빈")}</div><div class="bins">${FARM.feed.bins
    .map((b, i) => {
      const x = T.find(r => r.f === b.feed) || {},
        d = fcToday(b.feed),
        [lL, lR] = binLevels(b, Math.min(x.kg || 0, b.cap)),
        P = binPx(b);
      return `<button type="button" class="bin ${d ? "done" : ""}" data-a="binOpen" data-v="${i}"><svg viewBox="0 ${P.B - 238} 120 242" aria-hidden="true">${binSvg(b, "c" + i, lL, lR, binCol(x.days))}</svg><b>${esc(tn(b.name))}</b><span>${x.kg == null ? t("기록 필요") : (Math.min(x.kg, b.cap) / 1000).toFixed(1) + "t"}</span><em class="${d ? "fc-ok" : "fc-no"}">${d ? `✓ ${localTimeOf ? localTimeOf(d.createdAt) : ""}` : t("점검 전")}</em></button>`;
    })
    .join("")}</div>`;
  const bags = it.filter(x => x.bag);
  if (bags.length)
    h += `<div class="sec-t">${t("포대 사료")} <span>${t("남은 포대 수")}</span></div><div class="panel">${bags
      .map(x => {
        const r = T.find(q => q.f === x.k) || {},
          d = fcToday(x.k),
          n = ui.bags[x.k] ?? (r.kg != null ? Math.floor(r.kg / x.bag.kg) : 0);
        return `<div class="setrow"><span><b>${esc(tn(x.k))}</b> <small class="sow-meta">${x.bag.kg}kg · ${r.use > 0 ? `${t("하루")} ${Math.round(r.use)}kg · ${t("약")} ${Math.floor((n * x.bag.kg) / r.use)}${t("일분")}` : t("지금 안 씀")}${d ? ` · <span style="color:var(--good)">✓ ${t("오늘 기록")}</span>` : ""}</small></span>${fcPhotoBtn(x.k)}<div class="stepper"><button type="button" data-a="fcBag" data-v="${esc(x.k)}" data-k="-1" aria-label="−">−</button><input type="number" value="${n}" readonly aria-label="${esc(tn(x.k))}"><button type="button" data-a="fcBag" data-v="${esc(x.k)}" data-k="1" aria-label="+">+</button></div></div>`;
      })
      .join(
        ""
      )}<button class="act pri" type="button" data-a="fcBagSave" style="width:100%;margin-top:8px">${t("포대 수 저장")}</button></div>`;
  if (!fcBoss()) return h; // 직원은 잔량만
  return h + fcPlanBtn();
}
// 급여 점검·주문 계획은 버튼 하나 안에(대표 2027-01-01 ‘버튼을 하나 만들어 그 안에’)
const fcPlanBtn = () =>
  `<button class="act" type="button" data-a="fcPlan" data-v="1" style="width:100%;padding:15px;font-size:16px;margin-top:14px">📋 ${t("급여 점검·주문 계획 보기")} ›</button>`;
function vFeedPlanPage() {
  return `<div class="pagehd"><button class="back" type="button" data-a="fcPlan" data-v="">‹ ${t("사료 점검")}</button><h2>${t("급여 점검·주문 계획")}</h2></div>${vFeedDev()}${vFeedPlan()}`;
}
function localTimeOf(iso) {
  try {
    const d = new Date(iso);
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  } catch (e) {
    return "";
  }
}
Object.assign(A, {
  fcBag: (v, el) => {
    const T = feedTable(),
      r = T.find(q => q.f === v) || {},
      b = feedBag(v),
      cur = ui.bags[v] ?? (r.kg != null ? Math.floor(r.kg / b.kg) : 0);
    ui.bags[v] = Math.max(0, cur + Number(el.dataset.k));
    render();
  },
  fcBagSave: () => {
    const T = feedTable();
    fcItems()
      .filter(x => x.bag)
      .forEach(x => {
        const r = T.find(q => q.f === x.k) || {},
          n = ui.bags[x.k] ?? (r.kg != null ? Math.floor(r.kg / x.bag.kg) : null);
        if (n != null)
          addRecord("사료", TODAY, { kind: x.k, mode: "빈 잔량", kg: n * x.bag.kg, bags: n, ...fcPhotoTake(x.k) });
      });
    ui.bags = {};
    render();
    toast(t("포대 수를 저장했습니다"));
  },
  fcPlan: v => {
    ui.fcPlan = !!v;
    render();
    window.scrollTo(0, 0);
  },
  fcByT: v => {
    state.feedCheckBy = v;
    save();
    render();
  }
});
function fcBySet() {
  const c = feedCheckBy();
  return `<div class="sec-t">${t("사료 잔량 점검 마감")} <span>${t("매일 오전 · 지나면 할 일이 빨강")}</span></div><div class="panel"><div class="chipwrap">${["08:00", "09:00", "10:00", "11:00", "12:00"].map(v => `<button type="button" class="chip wrap ${c === v ? "on" : ""}" data-a="fcByT" data-v="${v}">${v}</button>`).join("")}</div></div>`;
}
