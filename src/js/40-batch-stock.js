/* ================= v0.2 · 돈군 ================= */
const LOSS = FARM.stageLoss;
function isoWeek(s) {
  const t = new Date(toUTC(s));
  const d = (t.getUTCDay() + 6) % 7;
  const th = new Date(t.getTime() + (3 - d) * 864e5);
  const y = th.getUTCFullYear();
  const j = Date.UTC(y, 0, 1);
  return { y, w: 1 + Math.floor((th.getTime() - j) / (7 * 864e5)) };
}
function weekStart(s) {
  const t = new Date(toUTC(s));
  const wd = (t.getUTCDay() + 6) % 7;
  return addDays(s, -wd);
}
// 화면에 보일 돈군 이름(작업자 언어). 기록·알림에 남길 때는 bName
const bLbl = k => bName(k).replace("돈군", t("돈군"));
function bName(k) {
  const i = isoWeek(k),
    c = isoWeek(TODAY);
  return `${i.y !== c.y ? String(i.y).slice(2) + "-" : ""}W${i.w} 돈군`;
}
function bAgo(k) {
  const n = Math.round(diff(k, weekStart(TODAY)) / 7);
  return n <= 0 ? t("이번 주") : n + (LANG === "ko" ? "" : " ") + t("주 전");
}
const shipAge = () => state.cfg.stage.reduce((s, x) => s + x[1], 0);
const bAgeAt = (k, d) => Math.max(diff(k, d) < -7 ? -1 : 0, Math.floor(diff(k, d) / 7)); // 두 주를 묶은 돈군은 첫 주에 열쇠보다 일주일 먼저 시작 → 0주령
const bAge = b => bAgeAt(b.k, REF);
function stagePlan(ageW) {
  let a = 0;
  for (const [n, w] of state.cfg.stage) {
    a += w;
    if (ageW < a) return n;
  }
  return "출하";
}
// 짐작 두수(단계별 손실률) — 기록이 없는 나이·앞으로의 계획용
function bHeadsEst(b, ageW) {
  let n = b.live,
    a = ageW;
  state.cfg.stage.forEach(([nm, len], i) => {
    if (a <= 0) return;
    n *= 1 - (LOSS[i] * Math.min(a, len)) / len;
    a -= len;
  });
  return Math.round(n);
}
// 실제 두수 장부(대표 2026-12-30): 시작 두수(n0, d0) − 폐사 ± 실사 맞춤
// 폐사는 돈사별 기록 → 그날 그 돈사에 있는 돈군 중 가장 늦게 들어온(어린) 돈군에서 뺌 · 실사는 장부와 차이를 같은 순서로 맞춤
// 모돈·웅돈 폐사, 돈군 없는 돈사(교배·임신사)는 빼지 않음 · 출하는 지금처럼 출하 나이에 돈군이 끝남
function headLedger() {
  return memo("hledger", () => {
    const B = batches().filter(b => b.n0 > 0),
      H = {},
      ev = {},
      who = {},
      isBarn = x => state.cfg.stage.some(([n]) => n === x);
    B.forEach(b => {
      H[b.k] = b.n0;
      ev[b.k] = [];
    });
    const inBarn = (barn, D) =>
      B.filter(b => b.d0 <= D && diff(b.k, D) >= -7 && stagePlan(bAgeAt(b.k, D)) === barn).sort((a, b) =>
        b.k.localeCompare(a.k)
      );
    const E = [
      ...recsOf("폐사")
        .filter(r => r.data && isBarn(r.data.barn) && r.data.stage !== "모돈" && r.data.stage !== "웅돈")
        .map(r => ({ r, o: 0 })),
      ...recsOf("실사")
        .filter(r => r.data && isBarn(r.data.barn))
        .map(r => ({ r, o: 1 }))
    ];
    // 이유(대표 2026-12-31): 분만 주 돈군의 모든 복이 이유하면, 마지막 이유일에 돈군 두수 = 이유두수 합계(그날의 실사)
    const W = recsOf("이유");
    B.forEach(b => {
      if (!b.f || !b.f.length) return;
      let n = 0,
        last = "";
      for (const f of b.f) {
        const nx = recsOf("분만").find(g => g.data.sow === f.data.sow && g.workDate > f.workDate),
          w = W.find(x => x.data.sow === f.data.sow && x.workDate >= f.workDate && (!nx || x.workDate < nx.workDate));
        if (!w) return;
        n += +w.data.n || 0;
        if (w.workDate > last) last = w.workDate;
      }
      if (last > b.d0) E.push({ r: { workDate: last }, o: 2, b, n }); // 초기 등록(d0) 전 이유는 이미 등록 두수에 들어 있음
    });
    E.sort((a, b) => a.r.workDate.localeCompare(b.r.workDate) || a.o - b.o);
    E.forEach(({ r, o, b: wb, n: wn }) => {
      if (o === 2) {
        const x = wn - H[wb.k];
        H[wb.k] = wn;
        if (x) ev[wb.k].push([r.workDate, x]);
        return;
      }
      const d = r.workDate,
        // 폐사: 방의 돈군(bk)·복(모돈)을 알면 그 돈군에서 뺌(62b)
        own =
          !o &&
          B.find(
            x =>
              x.d0 <= d &&
              H[x.k] > 0 &&
              (r.data.bk
                ? x.k === r.data.bk
                : r.data.sow && x.f.some(f => f.data.sow === r.data.sow && f.workDate <= d && diff(f.workDate, d) < 60))
          ),
        C = own ? [own] : inBarn(r.data.barn, d);
      if (!C.length) return;
      if (!o) {
        const b = C.find(x => H[x.k] > 0) || C[0],
          n = Math.min(+r.data.n || 0, H[b.k]);
        H[b.k] -= n;
        ev[b.k].push([d, -n]);
        who[r.id] = b.k;
      } else {
        let delta = (+r.data.n || 0) - C.reduce((s, b) => s + H[b.k], 0);
        for (const b of C) {
          if (!delta) break;
          const x = delta > 0 ? delta : Math.max(delta, -H[b.k]);
          H[b.k] += x;
          ev[b.k].push([d, x]);
          delta -= x;
        }
      }
    });
    const z = {};
    B.forEach(b => (z[b.k] = [b.n0, b.d0]));
    return { ev, who, z };
  });
}
function bHeads(b, ageW) {
  const L = headLedger(),
    z = L.z[b.k];
  if (!z || b.live !== b.live0) return bHeadsEst(b, ageW); // 장부 없음 · 계획용으로 두수를 바꾼 돈군
  const cur = bAge(b),
    dAt = ageW >= cur ? REF : addDays(b.k, ageW * 7 + 6);
  if (dAt < z[1]) return bHeadsEst(b, ageW); // 등록 전 나이 → 짐작
  const n = z[0] + L.ev[b.k].filter(e => e[0] <= dAt).reduce((s, e) => s + e[1], 0);
  return Math.max(0, Math.round(ageW > cur ? (n * survF(ageW)) / survF(cur) : n));
}
// 방별 백신(48c) 중 돈군을 모르고 넣은 기록도 그 돈사에 있던 돈군의 접종으로 셈(대표 2027-01-01 ‘했으면 했다고’)
// 돈군의 방을 알면 그 방 가운데 맞은 방 비율, 모르면 그 돈사 돈군 모두 맞은 것으로 봄
function penVaxShare(b, p) {
  const hit = new Set();
  let all = 0;
  recsOf("돈군백신").forEach(r => {
    const d = r.data;
    if (d.batch || !d.pens || d.vax !== p.name || r.workDate < b.k || r.workDate > REF) return;
    const mine = Object.keys(state.penOf || {}).filter(k => state.penOf[k] === b.k && k.split("|")[0] === d.barn);
    if (mine.length) mine.filter(k => d.pens.includes(k.split("|")[1])).forEach(k => hit.add(k));
    else if (stagePlan(Math.floor(diff(b.k, r.workDate) / 7)) === d.barn) all = 1;
  });
  if (!hit.size) return all;
  const B = new Set([...hit].map(k => k.split("|")[0]));
  return hit.size / Object.keys(state.penOf).filter(k => state.penOf[k] === b.k && B.has(k.split("|")[0])).length;
}
function bVax(b, p) {
  const due = bvaxOn(b.k, p),
    need = bHeads(b, Math.floor(p.day / 7)),
    recs = recsOf("돈군백신").filter(r => r.data.batch === b.k && r.data.vax === p.name),
    done = Math.max(
      recs.reduce((s, r) => s + (r.data.n || 0), 0),
      Math.round(need * penVaxShare(b, p))
    );
  const over = REF > addDays(due, 6);
  const st =
    done >= need * 0.98
      ? "done"
      : !done && state.vaxFrom && addDays(due, 6) < state.vaxFrom
        ? "skip" // 백신을 새로 시작한 날(대표 2027-01-01) 전에 끝난 차례는 누락으로 안 봄
        : done > 0
          ? over
            ? "part"
            : "partnow"
          : over
            ? "late"
            : REF >= due
              ? "due"
              : diff(REF, due) <= 7
                ? "soon"
                : "plan";
  return { p, due, need, done, recs, st };
}
const liveBatches = () =>
  batches().filter(b => bAge(b) >= 0 && bAge(b) < shipAge() && (!state.batchCut || b.k >= state.batchCut));
// 백신 할 일·달력의 이름: 방을 알면 ‘자돈사 1·2방’, 모르면 돈사 (대표 2027-01-01 ‘W44 돈군은 의미가 없다’)
const batchAt = b => batchPens(b.k) || esc(t(stagePlan(bAge(b))));
const VST = {
  done: ["done", "완료"],
  part: ["late", "일부 · 기한 지남"],
  partnow: ["part", "일부 접종"],
  late: ["late", "누락"],
  due: ["due", "이번 주"],
  soon: ["soon", "다음 주"],
  plan: ["", "예정"],
  skip: ["skip", "시작 전"]
};

/* ================= v0.2 · 재고 ================= */
const CATS = ["항생제", "사료첨가제", "소독제", "비품", "백신", "정액", "기타"];
const itemNames = cat => state.items.filter(i => !i.hidden && i.cat === cat).map(i => i.name);
const itemById = id => state.items.find(i => i.id === id);
const itemId = name => (state.items.find(i => i.name === name) || {}).id;
function stockRecs(it) {
  return memo("sr|" + it.id, () => stockRecs0(it));
}
function stockRecs0(it) {
  if (/^주사침/.test(it.name))
    return state.records
      .filter(r => (r.type === "재고" && r.data.item === it.id) || needleUse(it, r) > 0)
      .map(r => (r.type === "재고" ? r : { ...r, type: "_침", data: { n: needleUse(it, r) } }));
  return (stockIdx()[it.id] || []).slice();
}
// 품목별 기록 표: 기록을 한 번만 훑어 품목마다 나눠 둠(예전엔 품목 21개마다 기록 전체를 다시 걸러 할 일 계산의 약 40% · 밤 점검 2026-12-04, 결과 같음)
// 재고 = 품목 id · 돈군백신 = 제품 이름들 · 백신 = 백신 이름 → 제품(vaxProds) · 교배 = 정액 이름 · 약품 = 약 이름
function stockIdx() {
  return memo("stI", () => {
    const byName = {},
      M = {};
    state.items.forEach(i => (byName[i.name] = byName[i.name] || []).push(i.id));
    state.records.forEach(r => {
      const seen = new Set(),
        add = id => {
          if (id == null || seen.has(id)) return;
          seen.add(id);
          (M[id] = M[id] || []).push(r);
        },
        addN = nm => (byName[nm] || []).forEach(add);
      if (r.type === "재고") add(r.data.item);
      else if (r.type === "돈군백신") [].concat(r.data.prod).forEach(addN);
      else if (r.type === "백신") vaxProds(r.data.name).forEach(addN);
      else if (r.type === "교배") addN(r.data.semen);
      else if (r.type === "약품") addN(r.data.name);
    });
    return M;
  });
}
function delta(r) {
  if (r.type === "_침") return -r.data.n;
  if (r.type === "재고") return r.data.mode === "입고" ? r.data.qty : r.data.mode === "사용" ? -r.data.qty : 0;
  if (r.type === "돈군백신") return -(r.data.n || 0);
  if (r.type === "약품") return -(r.data.qty || 1);
  return -(r.data.pk || semenDose(r.data.round));
}
// 교배 한 번에 쓰는 정액 팩 수(1차 반 · 2차 한 팩 · 3차 반, FARM.semen.dose 05)
const semenDose = round => FARM.semen.dose[parseInt(round) - 1] || 0.5;
const doseTxt = n => (n === 0.5 ? t("반 팩") : n + t(FARM.semen.unit));
// 정액 주문일 = 교배 하루 전(FARM.semen.lead), 그날이 토·일이면 앞 금요일(대표 2026-12-31)
const semenBy = m => {
  const d = addDays(m, -FARM.semen.lead),
    w = dow(d);
  return w === 0 ? addDays(d, -2) : w === 6 ? addDays(d, -1) : d;
};
function semenOrder() {
  let n = 0,
    on = null; // 가장 빠른 교배 예정일
  const add = (m, k) => {
    n += k;
    if (!on || m < on) on = m;
  };
  activeSows().forEach(s => {
    const i = statusOf(s);
    if (reguHeld().has(s.id) || isEmptySow(s, i)) return; // 레규 그룹은 아래에서, 공태는 레규가 끝날 때 셈
    if (i.stage === "이유") {
      const m = mateOn(i.since);
      if (semenBy(m) <= TODAY && diff(i.since, TODAY) <= 7) add(m < TODAY ? TODAY : m, 1);
    } else if (i.stage === "재교배") add(TODAY, 1);
  });
  reguSemen().forEach(x => add(x.on, x.n)); // 레규 동기화 그룹 정시 교배(84)
  const doses = n * state.cfg.semenPerSow,
    stock = state.items.filter(x => x.cat === "정액" && !x.hidden).reduce((s, x) => s + (stockOf(x).qty || 0), 0);
  return { n, on, doses, stock, order: Math.max(0, doses - stock) };
}
// ‘1/4(월) 교배 2두’ · 이미 교배할 모돈이면 ‘지금 교배할 2두’
const semenWhen = so =>
  so.on > TODAY
    ? tf("{d}부터 교배 예정 {n}두", { d: kDate(so.on), n: so.n })
    : tf("지금 교배할 모돈 포함 {n}두", { n: so.n });
// 정액 주문 마감 시계: 13:00 주의, 15:30 긴급, 16:00 마감
function semenClock() {
  const n = new Date(),
    hm = pad(n.getHours()) + ":" + pad(n.getMinutes()),
    S = FARM.semen;
  return hm >= S.deadline
    ? { sev: "bad", txt: tf("{t} 마감 지남", { t: S.deadline }) }
    : hm >= S.alerts[1]
      ? { sev: "bad", txt: tf("{t} 마감 임박", { t: S.deadline }) }
      : hm >= S.alerts[0]
        ? { sev: "warn", txt: tf("{t}까지 주문", { t: S.deadline }) }
        : { sev: "ok", txt: tf("{t}까지 주문", { t: S.deadline }) };
}
function extraTodos() {
  const bv = [];
  liveBatches().forEach(b =>
    state.cfg.prog.forEach(p => {
      const v = bVax(b, p);
      if (["due", "partnow", "late", "part"].includes(v.st))
        bv.push({
          b,
          v,
          label: `${bAge(b)}${t("주령")} · ${tn(p.name)} · ${v.done}/${v.need}${t("두")}`,
          sev: v.st === "late" || v.st === "part" ? "bad" : "warn"
        });
    })
  );
  const low = state.items
    .filter(it => !it.hidden)
    .map(it => ({ it, s: stockOf(it) }))
    .filter(x => x.s.qty !== null && x.s.qty < x.it.par)
    .map(x => ({
      item: x.it,
      label: `${t("재고")} ${x.s.qty}${t(x.it.unit)} / ${t("적정")} ${x.it.par}${t(x.it.unit)}`,
      sev: "bad"
    }));
  const so = semenOrder();
  return [
    { k: "bvax", t: "돈군 백신 (이번 주 · 누락)", items: bv, act: "bvax" },
    {
      k: "order",
      t: "정액 주문 (교배 하루 전)",
      items:
        so.order > 0
          ? [
              {
                order: so,
                label: `${semenClock().txt} · ${semenWhen(so)} × ${state.cfg.semenPerSow}${t(FARM.semen.unit)} = ${so.doses}${t(FARM.semen.unit)} · ${t("재고")} ${so.stock}${t(FARM.semen.unit)} → ${so.order}${t(FARM.semen.unit)} ${t("주문")}`,
                sev: semenClock().sev
              }
            ]
          : [],
      act: null
    },
    { k: "stock", t: "재고 부족", items: low, act: "stock" },
    ...vaxTodos(),
    ...feedTodos(),
    ...amTodos(),
    ...fcTodos(),
    ...devTodos(),
    ...gfTodos(),
    ...closeTodos(),
    ...mate2Todos(),
    ...hoTodos(),
    ...binEmptyTodos(),
    ...reguTodos(),
    ...reguMateTodos(),
    ...moveTodos(),
    ...induceTodos(),
    ...hormTodos(),
    ...vaxCountTodos()
  ];
}
