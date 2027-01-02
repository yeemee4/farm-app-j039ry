/* ================= 백신 재고 (대표 2027-01-01): 실제 제품을 병 단위로 · 현황판에 보임 · 쓴 만큼 대표가 입력하면 빠짐 · 한 달에 한 번 실사 =================
   제품 = state.items 중 per(1병 두분)가 있는 것 {grp 병 이름(고정 분류 FARM.vaxKinds — 회사·제품이 바뀌어도 그대로), per, exp 유효기한, note}. 수량은 ‘재고’ 기록(입고·사용·실사, 병)만으로 계산 —
   접종 기록(백신·돈군백신)은 병종 이름(HE, PED…) 품목에만 걸리므로 여기서 두 번 빠지지 않음 */
const vxProds = () => state.items.filter(i => i.per && !i.hidden);
const vxKinds = () => [...new Set([...FARM.vaxKinds, ...vxProds().map(i => i.grp)])];
const vxLeft = it => diff(TODAY, it.exp); // 유효기한까지 남은 날
// 유효기한 표시: 지남 = 빨강 · 60일 안 = 주황
function vxExp(it) {
  if (!it.exp) return { sev: "warn", txt: t("유효기한 모름") };
  const d = vxLeft(it);
  return d < 0
    ? { sev: "bad", txt: `${t("유효기한 지남")} ${it.exp}` }
    : { sev: d <= 60 ? "warn" : "", txt: `${t("유효기한")} ${it.exp}${d <= 60 ? ` · D−${d}` : ""}` };
}
// 병 사진(대표 2027-01-01: 외국인 직원이 병 모양으로 알아보게): state.vaxPic[품목 id] — 누구나 보고 누르면 크게, 대표만 넣음
const vxAdm = () => can("admin") && !ROOKIE; // 신입 직원용 화면은 대표 계정이어도 보기만
const vxPic = it => (state.vaxPic || {})[it.id];
document.addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.vxpic,
    fl = e.target.files && e.target.files[0];
  if (!id || !fl || !can("admin")) return;
  shrinkPhoto(fl, 480, u => {
    (state.vaxPic = state.vaxPic || {})[id] = u;
    save();
    keepScroll(render);
    toast(t("병 사진을 저장했습니다"));
  });
});
const vxCol = s => (s === "bad" ? "var(--red)" : s === "warn" ? "var(--amber)" : "var(--muted)");
// 병별 합계: [{g, L:[{it, q}], btl, head, sev}] 고정 분류 순서(목록에 없는 병은 맨 뒤)
function vxGroups() {
  const G = [];
  vxProds().forEach(it => {
    const q = stockOf(it).qty;
    let g = G.find(x => x.g === it.grp);
    if (!g) G.push((g = { g: it.grp, L: [], btl: 0, head: 0, sev: "" }));
    g.L.push({ it, q });
    g.btl += q || 0;
    g.head += (q || 0) * it.per;
    const e = q > 0 ? vxExp(it).sev : "";
    if (e === "bad" || (e && !g.sev)) g.sev = e;
  });
  G.forEach(g => {
    if (g.btl <= 0) g.sev = "bad";
  });
  const ord = g => (FARM.vaxKinds.includes(g) ? FARM.vaxKinds.indexOf(g) : 99);
  return G.sort((a, b) => ord(a.g) - ord(b.g));
}
// 이번 달에 아직 실제로 세지 않은 제품이 있으면 실사할 때
const vxLast = it =>
  recsOf("재고")
    .filter(r => r.data.item === it.id && r.data.mode === "실사")
    .reduce((m, r) => (r.workDate > m ? r.workDate : m), "");
const vxCountDue = () => vxProds().filter(it => vxLast(it).slice(0, 7) < TODAY.slice(0, 7));
function vaxCountTodos() {
  const L = can("admin") && REF === TODAY ? vxCountDue() : [];
  const it = { vcnt: TODAY.slice(0, 7), label: `${L.length}${t("개 제품 병 수 세기")}`, sev: "warn" };
  return [{ k: "vaxcnt", t: "백신 재고 실사 (한 달에 한 번)", items: L.length ? [it] : [], act: null }];
}
const vxStep = (v, attr) =>
  `<div class="stepper"><button type="button" data-a="vxN" data-v="-1" aria-label="${t("줄이기")}">−</button><input type="number" inputmode="numeric" min="0" value="${v}" ${attr} aria-label="${t("병 수")}"><button type="button" data-a="vxN" data-v="1" aria-label="${t("늘리기")}">+</button></div>`;
function vaxPanel() {
  const P = vxProds(),
    adm = vxAdm(),
    E = (adm && ui.vx) || {};
  let h = "";
  if (adm && vxCountDue().length)
    h += `<div class="banner"><b>${t("이번 달 백신 실사")}</b><span>${t("남은 병을 직접 세어 맞춰 주세요.")}</span><button class="act pri" type="button" data-a="vxOpen" data-v="count" style="flex:none;white-space:nowrap">${t("실사하기")}</button></div>`;
  if (!P.length) h += `<div class="empty">${t("등록한 백신이 없습니다.")}</div>`;
  let all = "";
  vxGroups().forEach(g => {
    let c = "";
    c += `<div class="sec-t">${esc(t(g.g))} <small class="sow-meta">${g.btl}${t("병")} · ${g.head.toLocaleString()}${t("두분")}</small></div><div class="panel">`;
    g.L.forEach(({ it, q }) => {
      const e = vxExp(it),
        on = E.id === it.id;
      c += `<div class="vx-row"><div class="setrow">${vxPic(it) ? `<button type="button" class="vx-pic${adm ? "" : " big"}" data-a="vxView" data-v="${it.id}" aria-label="${t("병 사진")}"><img src="${vxPic(it)}" alt=""></button>` : adm ? "" : `<span class="vx-pic big none">${t("사진 아직 없음")}</span>`}<span style="flex:1"><b>${esc(tn(it.name))}</b>${LANG === "ko" ? "" : ` <small class="sow-meta">(${esc(it.name)})</small>`}<br><small class="sow-meta">${t("1병")} ${it.per}${t("두분")} · <span style="color:${vxCol(e.sev)}">${e.txt}</span>${it.note ? `<br><span style="color:var(--amber)">${esc(t(it.note))}</span>` : ""}</small></span><b class="vx-q"${q > 0 ? "" : ` style="color:var(--red)"`}>${q === null ? "—" : q}${t("병")}</b></div>`;
      if (on)
        c += `<div class="f"><span class="lb">${t(E.mode === "사용" ? "몇 병 썼나요?" : "몇 병 들어왔나요?")}</span>${vxStep(1, `id="vxQty"`)}</div>${E.mode === "입고" ? `<div class="f"><label for="vxExp">${t("유효기한 (선택)")}</label><input type="date" id="vxExp"></div>` : ""}<div class="acts"><button class="act pri" type="button" data-a="vxSave" data-v="${it.id}">${t(E.mode === "사용" ? "사용 저장" : "입고 저장")}</button><button class="act" type="button" data-a="vxOpen" data-v="">${t("취소")}</button></div>`;
      else if (adm)
        c += `<div class="acts"><button class="act pri" type="button" data-a="vxOpen" data-v="사용" data-k="${it.id}">${t("사용했어요")}</button><button class="act" type="button" data-a="vxOpen" data-v="입고" data-k="${it.id}">${t("입고")}</button><label class="act" style="cursor:pointer">📷 ${t(vxPic(it) ? "사진 바꾸기" : "병 사진")}<input type="file" accept="image/*" data-vxpic="${it.id}" hidden></label></div>`;
      c += `</div>`;
    });
    c += `</div>`;
    all += pcW("pc-vx", c);
  });
  h += pcW("pc-cards", all);
  if (!adm) return h;
  if (E.mode === "add")
    h += `<div class="panel"><h3 style="margin:0">${t("백신 추가")}</h3><div class="f"><label for="vaName">${t("제품 이름")}</label><input type="text" id="vaName"></div>
      <div class="f"><label for="vaGrp">${t("어떤 병 백신인가요?")}</label><select id="vaGrp"><option value="">${t("골라 주세요")}</option>${vxKinds()
        .map(k => `<option value="${esc(k)}">${esc(t(k))}</option>`)
        .join(
          ""
        )}</select><input type="text" id="vaGrp2" placeholder="${t("목록에 없는 병이면 여기에 병 이름")}" aria-label="${t("새 병 이름")}"></div>
      <div class="row2"><div class="f" style="flex:1"><label for="vaPer">${t("1병 두분")}</label><input type="number" id="vaPer" inputmode="numeric" value="10"></div><div class="f" style="flex:1"><label for="vaN">${t("병 수")}</label><input type="number" id="vaN" inputmode="numeric"></div></div>
      <div class="f"><label for="vaExp">${t("유효기한 (선택)")}</label><input type="date" id="vaExp"></div>
      <div class="acts"><button class="act pri" type="button" data-a="vxAdd">${t("추가")}</button><button class="act" type="button" data-a="vxOpen" data-v="">${t("취소")}</button></div></div>`;
  else
    h += `<div class="acts"><button class="act" type="button" data-a="vxOpen" data-v="count">${t("실사하기")}</button><button class="act" type="button" data-a="vxOpen" data-v="add">+ ${t("백신 추가")}</button></div>`;
  return h;
}
function vaxCountForm() {
  return `<div class="note">${t("지금 냉장고에 남은 병을 세어 넣으세요. 저장하면 재고가 센 수량으로 바뀝니다.")}</div><div class="panel">${vxGroups()
    .flatMap(g => g.L.map(x => x.it))
    .map(it => {
      const q = stockOf(it).qty || 0;
      return `<div class="setrow"><span><b>${esc(t(it.grp))}</b><br><small class="sow-meta">${esc(tn(it.name))}<br>${t("장부")} ${q}${t("병")}</small></span>${vxStep(q, `data-vxc="${it.id}"`)}</div>`;
    })
    .join("")}</div><button class="save" type="button" data-a="vxCount">${t("실사 저장")}</button>`;
}
function vVaxStock() {
  const cnt = ui.vx && ui.vx.mode === "count" && vxAdm();
  return `<div class="pagehd"><button class="back" type="button" ${cnt ? `data-a="vxOpen" data-v=""` : `data-a="tab" data-v="${ROOKIE ? "home" : "drug"}"`}>‹ ${t(cnt ? "백신 재고" : ROOKIE ? "홈" : "약품·재고")}</button><h2>${t(cnt ? "백신 재고 실사" : "백신 재고")}</h2></div>${cnt ? vaxCountForm() : `<div class="note">${t(vxAdm() ? "‘사용했어요’로 넣은 만큼만 재고에서 빠집니다. 접종 기록으로는 빠지지 않습니다." : "병 사진을 누르면 크게 보입니다.")}</div>${vaxPanel()}`}`;
}
const vxDay = v => /^\d{4}-\d\d-\d\d$/.test(v || "");
Object.assign(A, {
  vxOpen: (v, el) => {
    ui.vx = v ? { mode: v, id: el && el.dataset.k } : null;
    if (tab !== "vaxs") go("vaxs");
    else if (v === "count" || !v) render();
    else keepScroll(render);
    if (v === "count") window.scrollTo(0, 0);
  },
  vxView: v => {
    const it = itemById(v);
    $("#sheetRoot").innerHTML =
      `<div class="scrim" data-a="scrim"><div class="sheet"><div class="sh-hd"><h2>${esc(tn(it.name))}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd"><b>${esc(t(it.grp))}</b><img src="${vxPic(it)}" alt="" style="width:100%;border-radius:14px"></div></div></div>`;
  },
  vxN: (v, el) => {
    const i = el.closest(".stepper").querySelector("input");
    i.value = Math.max(0, (+i.value || 0) + Number(v));
  },
  vxSave: v => {
    if (!can("admin")) return;
    const it = itemById(v),
      mode = ui.vx.mode,
      n = +$("#vxQty").value,
      q = stockOf(it).qty || 0;
    if (!(n > 0)) return toast(t("병 수를 넣어 주세요"));
    if (mode === "사용" && n > q) return toast(`${t("남은 병보다 많습니다")} (${q}${t("병")})`);
    const exp = mode === "입고" ? $("#vxExp").value : "";
    // 유효기한은 남은 병 중 가장 빠른 것 · 다 쓴 뒤 들어오면 새 것으로
    if (vxDay(exp) && (q <= 0 || !it.exp || exp < it.exp)) it.exp = exp;
    const r = addRecord("재고", TODAY, { item: it.id, mode, qty: n, ...(vxDay(exp) ? { exp } : {}) });
    ui.vx = null;
    keepScroll(render);
    undoToast(`${t(it.grp)} ${t(mode)} ${n}${t("병")} · ${t("남은")} ${stockOf(it).qty}${t("병")}`, [r.id]);
  },
  vxCount: () => {
    if (!can("admin")) return;
    const el = [...document.querySelectorAll("[data-vxc]")];
    if (el.some(e => e.value === "" || !(+e.value >= 0))) return toast(t("병 수를 모두 넣어 주세요"));
    const ids = el.map(e => {
      const it = itemById(e.dataset.vxc);
      return addRecord("재고", TODAY, { item: it.id, mode: "실사", qty: +e.value, est: stockOf(it).qty || 0 }).id;
    });
    ui.vx = null;
    render();
    window.scrollTo(0, 0);
    undoToast(t("백신 재고 실사") + " " + t("저장했습니다"), ids);
  },
  vxAdd: () => {
    if (!can("admin")) return;
    const name = $("#vaName").value.trim(),
      per = +$("#vaPer").value,
      n = $("#vaN").value,
      exp = $("#vaExp").value,
      grp = $("#vaGrp2").value.trim() || $("#vaGrp").value;
    if (!grp) return toast(t("어떤 병 백신인지 골라 주세요"));
    if (!name) return toast(t("제품 이름을 넣어 주세요"));
    if (state.items.some(i => i.name === name && !i.hidden)) return toast(t("이미 있는 품목입니다"));
    if (!(per > 0)) return toast(t("1병 두분을 넣어 주세요"));
    if (n === "" || !(+n >= 0)) return toast(t("병 수를 넣어 주세요"));
    const it = {
      id: "i" + newId(),
      name,
      cat: "백신",
      unit: "병",
      par: 0,
      withdraw: 0,
      per,
      grp,
      exp: vxDay(exp) ? exp : ""
    };
    state.items.push(it);
    addRecord("재고", TODAY, { item: it.id, mode: "실사", qty: +n });
    ui.vx = null;
    render();
    toast(`${name} ${t("추가했습니다")}`);
  }
});
