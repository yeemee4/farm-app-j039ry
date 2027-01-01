/* ===== 사료 입고 (대표 2027-01-01 ‘직원은 잔량 체크만, 대표는 입고 기능이 있어야 돼’) =====
   사료 점검 화면(47d) 맨 위 [사료 들어왔어요] → 차 한 대로 온 것을 한 번에: 사료마다 −·＋ → 저장 = 사료마다 ‘사료’ 기록 입고.
   대표만(fcBoss). 직원은 잔량만: 입고·주문·급여 점검·사료 계획이 안 보이고, ‘사료’ 입력을 여는 버튼은 모두 잔량 점검으로 감(openInput 30) */
const fcBoss = () => can("admin") && !ROOKIE;
const fiStep = f => (feedBin(f) ? 500 : 1); // 빈 = kg, 포대 = 포
function openFeed(fv = {}) {
  closeSheet();
  ui.fcIn = fcBoss() && fv.mode !== "빈 잔량" ? { f: fv.kind || "" } : null;
  ui.fcPlan = null;
  go("feedchk");
}
function vFeedIn() {
  const T = feedTable(),
    done = recsOf("사료")
      .filter(r => r.data.mode === "입고" && r.workDate >= addDays(TODAY, -6))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const row = f => {
    const b = feedBin(f),
      x = T.find(r => r.f === f) || {},
      n = b ? x.kg : x.kg == null ? null : Math.floor(x.kg / feedBag(f).kg);
    return `<div class="setrow fi-row ${ui.fcIn.f === f ? "hit" : ""}"><span><b>${esc(tn(b ? b.name : f))}</b><br><small class="sow-meta">${b ? esc(tn(f)) + " · " : ""}${t("지금")} ${n == null ? "?" : n.toLocaleString() + (b ? "kg" : t("포"))}</small></span><div class="stepper fi"><button type="button" data-a="fiN" data-v="-1" data-k="${esc(f)}" aria-label="−">−</button><input type="number" inputmode="numeric" min="0" data-fi="${esc(f)}" placeholder="0" aria-label="${esc(tn(f))} ${t("들어온 양")}"><button type="button" data-a="fiN" data-v="1" data-k="${esc(f)}" aria-label="+">+</button></div></div>`;
  };
  return (
    `<div class="pagehd"><button class="back" type="button" data-a="fiOpen" data-v="">‹ ${t("사료 점검")}</button><h2>${t("사료 얼마나 들어왔나요?")}</h2></div>` +
    `<div class="f"><label for="fiDay">${t("들어온 날")}</label><input type="date" id="fiDay" value="${TODAY}" max="${TODAY}"></div>` +
    `<div class="sec-t">${t("사료 빈")} <span>kg</span></div>${FARM.feed.bins.map(b => row(b.feed)).join("")}` +
    `<div class="sec-t">${t("포대 사료")} <span>${t("포")}</span></div>${FARM.feed.bags.map(b => row(b.feed)).join("")}` +
    `<button class="act pri" type="button" data-a="fiSave" style="width:100%;padding:15px;font-size:17px">${t("저장")}</button>` +
    (done.length
      ? `<div class="sec-t">${t("최근 7일 들어온 사료")}</div><div class="panel">${done
          .map(
            r =>
              `<div class="setrow"><span><b>${esc(tn(r.data.kind))}</b> ${Number(r.data.kg).toLocaleString()}kg<br><small class="sow-meta">${kDate(r.workDate)} · ${esc(r.user)}</small></span><button class="sbtn" type="button" data-a="editRec" data-v="${r.id}">${t("수정")}</button></div>`
          )
          .join("")}</div>`
      : "")
  );
}
Object.assign(A, {
  fiOpen: v => {
    if (v && !fcBoss()) return;
    ui.fcIn = v ? { f: "" } : null;
    render();
    window.scrollTo(0, 0);
  },
  fiN: (v, el) => {
    const i = document.querySelector(`[data-fi="${el.dataset.k}"]`);
    i.value = Math.max(0, (+i.value || 0) + v * fiStep(el.dataset.k)) || "";
  },
  fiSave: () => {
    if (!fcBoss()) return;
    const day = $("#fiDay").value || TODAY,
      L = [...document.querySelectorAll("[data-fi]")]
        .map(i => ({ f: i.dataset.fi, n: Math.round(+i.value || 0) }))
        .filter(x => x.n > 0)
        .map(x => ({ kind: x.f, mode: "입고", kg: feedBin(x.f) ? x.n : x.n * feedBag(x.f).kg }));
    if (day > TODAY) return toast(t("앞날은 넣을 수 없어요"));
    if (!L.length) return toast(t("들어온 사료에 + 를 눌러 주세요"));
    for (const d of L) {
      const w = FORMS.사료.warn(d);
      if (w && !confirm(`${tn(d.kind)}: ${w}`)) return;
    }
    const ids = L.map(d => addRecord("사료", day, d).id);
    ui.fcIn = null;
    render();
    window.scrollTo(0, 0);
    undoToast(
      `${t("입고를 저장했습니다")} · ${L.map(d => `${tn(d.kind)} ${d.kg.toLocaleString()}kg`).join(", ")}`,
      ids
    );
  }
});
