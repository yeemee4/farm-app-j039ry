/* ================= 번식 탭: 번식 사이클 한 화면 (위 = 오늘 할 일, 아래 = 목표·성적) =================
   사이클 띠(단계별 두수, 누르면 그 단계 목록) · 오늘 번식 할 일 묶음 · 다음 2주 일정 · 이번 주 목표 · 최근 90일 성적 */
const BR_STAGES = [
  ["후보", "후보돈"],
  ["발정대기", "발정 대기"],
  ["재발공태", "재발·공태"],
  ["확인전", "교배·확정 전"],
  ["임신", "임신"],
  ["분만임박", "분만 임박"],
  ["포유", "포유"]
];
const BR_TODO = ["regumate", "regu", "horm", "mate2", "mate", "remate", "ret", "movein", "farrow", "wean", "order"];
const BR_EV = ["교배", "임신확인", "분만", "이유"];
// 최근 90일 성적: 첫 교배(같은 발정 3일 안은 하나) → 결과(임신·재발·공태·유산) · 재귀일수 · 정액별
function breedStats(days = 90) {
  const from = addDays(TODAY, -days),
    R = [...state.records].sort((a, b) => a.workDate.localeCompare(b.workDate)),
    by = {};
  R.forEach(r => {
    const s = r.data && r.data.sow;
    if (s && BR_EV.concat("임신확인").includes(r.type)) (by[s] = by[s] || []).push(r);
  });
  const M = [],
    ret = [];
  let lv = 0,
    nf = 0;
  Object.values(by).forEach(L => {
    let last = null,
      lastW = null;
    L.forEach(r => {
      if (r.type === "이유") lastW = r.workDate;
      if (r.type === "교배") {
        if (last && diff(last.d, r.workDate) <= 3) return;
        // 판정 없이 다시 교배했으면 앞 교배는 사고(재발을 안 적고 재교배만 한 경우 · 밤 점검 2026-12-24)
        if (last && !last.res) last.res = "사고";
        last = { d: r.workDate, semen: r.data.semen || "-", res: null };
        if (r.workDate >= from && diff(r.workDate, TODAY) >= 25) M.push(last);
        if (lastW && r.workDate >= from && diff(lastW, r.workDate) <= 60) ret.push(diff(lastW, r.workDate));
        lastW = null;
      } else if (r.type === "임신확인" && last && !last.res) last.res = r.data.result === "임신" ? "임신" : "사고";
      else if (r.type === "분만" && last) {
        if (!last.res) last.res = "임신";
        if (r.workDate >= from) {
          lv += +r.data.live || 0;
          nf++;
        }
      }
    });
  });
  const done = M.filter(m => m.res),
    ok = done.filter(m => m.res === "임신").length,
    sem = {};
  done.forEach(m => {
    const o = (sem[m.semen] = sem[m.semen] || { n: 0, ok: 0 });
    o.n++;
    if (m.res === "임신") o.ok++;
  });
  console.assert(ok <= done.length && done.length <= M.length, "breedStats");
  return {
    n: done.length,
    rate: done.length ? (ok / done.length) * 100 : null,
    ret: ret.length ? ret.reduce((a, b) => a + b, 0) / ret.length : null,
    live: nf ? lv / nf : null,
    sem
  };
}
function vBreed() {
  const S = activeSows().map(s => [s, statusOf(s)]),
    cnt = k => S.filter(([, i]) => i.key === k).length,
    sel = ui.brStage || "";
  let h = `<div class="pagehd"><h2>${t("번식")}</h2></div>`;
  // 1. 사이클 띠
  h += `<div class="br-cycle"><button type="button" class="${sel === "동기화" ? "on" : ""}" data-a="brStage" data-v="동기화"><b>${reguSows().size}</b><span>${t("동기화 중")}</span></button>${BR_STAGES.map(([k, l]) => `<button type="button" class="${sel === k ? "on" : ""}" data-a="brStage" data-v="${k}"><b>${cnt(k)}</b><span>${t(l)}</span></button>`).join("")}</div>`;
  // 2. 고른 단계의 모돈
  if (sel) {
    const L = S.filter(([s, i]) => (sel === "동기화" ? reguSows().has(s.id) : i.key === sel));
    h += `<div class="sec-t">${t((BR_STAGES.find(x => x[0] === sel) || [])[1] || (sel === "동기화" ? "동기화 중" : sel))} <span>${L.length}${t("두")} · <button type="button" class="linkbtn" data-a="brStage" data-v="">${t("닫기")}</button></span></div><div class="sowtiles">${L.map(([s, i]) => sowTile(s, i)).join("") || `<div class="empty">${t("없음")}</div>`}</div>`;
  }
  const top = h;
  h = "";
  // 3. 오늘 번식 할 일
  const td = buildTodos().filter(x => BR_TODO.includes(x.k) && x.items.length);
  h +=
    vEmpty() +
    vRegu() +
    `<div class="sec-t">${t("오늘 번식 할 일")} <span>${td.reduce((s, x) => s + bLeft(x), 0)}${t("묶음")}</span></div>`;
  h += td.length
    ? `<div class="todolist">${td.map(todoBtn).join("")}</div>`
    : `<div class="empty">${t("오늘 번식 할 일이 없습니다.")}</div>`;
  const left = h;
  h = "";
  // 4. 다음 2주 일정 (번식만)
  const { ev } = calEvents(),
    days = Object.keys(ev)
      .filter(d => d >= TODAY)
      .sort()
      .map(d => [d, ev[d].filter(([k]) => BR_EV.includes(k))])
      .filter(x => x[1].length);
  h += `<div class="sec-t">${t("다음 2주 일정")} <span><button type="button" class="linkbtn" data-a="tab" data-v="cal">${t("주간 달력")} ›</button></span></div><div class="panel br-days">${
    days
      .map(([d, E]) => {
        const c = {};
        E.forEach(([k]) => (c[k] = (c[k] || 0) + 1));
        return `<div class="setrow"><span><b>${kDate(d)}</b></span><span class="sow-meta">${Object.entries(c)
          .map(([k, n]) => `${t(L(k))} ${n}`)
          .join(" · ")}</span></div>`;
      })
      .join("") || `<div class="empty">${t("없음")}</div>`
  }</div>`;
  // 5. 이번 주 목표 (현황판 카드와 같은 그림)
  h += `<div class="sec-t">${t("이번 주 목표")}</div><div class="panel">${DASH_P.breed()[2]}</div>`;
  // 6. 최근 90일 성적
  const B = breedStats(),
    f1 = v => (v == null ? "-" : v.toFixed(1));
  h += `<div class="sec-t">${t("번식 성적")} <span>${t("최근 90일")}</span></div><div class="kv kv4">
    <div><small>${t("수태율")}</small><b>${B.rate == null ? "-" : Math.round(B.rate) + "%"}</b><small>${B.n}${t("복 판정")}</small></div>
    <div><small>${t("재귀 일수")}</small><b>${f1(B.ret)}${t("일")}</b><small>${t("이유 → 교배")}</small></div>
    <div><small>${t("복당 실산")}</small><b>${f1(B.live)}</b><small>${t("두")}</small></div>
    <div><small>${t("재발·공태")}</small><b>${cnt("재발공태")}</b><small>${t("지금")}</small></div></div>`;
  const sem = Object.entries(B.sem).sort((a, b) => b[1].n - a[1].n);
  if (sem.length)
    h += `<div class="panel">${sem.map(([k, o]) => `<div class="setrow"><span>${esc(tn(k))}</span><span><b>${Math.round((o.ok / o.n) * 100)}%</b> <small class="sow-meta">${o.ok}/${o.n}${t("복")}</small></span></div>`).join("")}</div>`;
  return top + pcW("pc-two", pcW("pc-col g12", left) + pcW("pc-col g12", h));
}
Object.assign(A, {
  brStage: v => {
    ui.brStage = ui.brStage === v ? "" : v;
    render();
  }
});
// 들어가는 곳: 더보기 · 모돈 탭 위 · 현황판 ‘이번 주 번식’

// ---- 발정동기화 (레규메이트): 묶음 시작(동기화 기록 1건) → 18일 매일 정한 시각·양 급여 확인(레규급여) → 끝난 뒤 4~7일 발정 예상 ----
const REGU0 = { days: 18, ml: 5, at: "08:00", from: 4, to: 7, late: 60 }; // 1두 mL · 급여 시각 · 발정 예상(끝난 다음 날부터 4~7일) · 시각 허용(분)
const reguCfg = () => ({ ...REGU0, ...(state.regu || {}) });
const reguFeeds = id => recsOf("레규급여").filter(r => r.data.batch === id);
function reguBatches() {
  return recsOf("동기화")
    .slice()
    .map(r => {
      const d = r.data,
        end = addDays(d.start, d.days - 1),
        day = diff(d.start, TODAY) + 1,
        F = reguFeeds(r.id),
        fed = new Set(F.map(x => x.workDate));
      const miss = [];
      for (let k = 0; k < Math.min(day - 1, d.days); k++) {
        const x = addDays(d.start, k);
        if (!fed.has(x)) miss.push(x);
      }
      const off = F.filter(x => x.data.off || x.data.ml !== d.ml).length;
      return {
        r,
        d,
        end,
        day,
        on: day >= 1 && day <= d.days,
        todayFed: fed.has(TODAY),
        miss,
        off,
        est: [addDays(end, 1 + reguCfg().from - 1), addDays(end, 1 + reguCfg().to - 1)]
      };
    })
    .filter(b => b.day <= b.d.days + reguCfg().to + 1);
}
// 지금 레규메이트 먹는 모돈 → "5/18" (번호: 며칠째/전체) · 모돈 탭 ‘레규 중’과 번식 탭 ‘동기화 중’이 같이 씀
function reguNow() {
  return memo("reguNow", () => {
    const o = {};
    reguBatches()
      .filter(b => b.on)
      .forEach(b => b.d.sows.forEach(x => (o[x] = `${b.day}/${b.d.days}`)));
    return o;
  });
}
const reguSows = () => new Set(Object.keys(reguNow()));
// 레규 그룹에 묶여 있는 모돈(시작 전·급여 중·끝나고 교배 기다리는 중) → 따로 교배·정액 주문을 세지 않음
const reguHeld = () => memo("reguHeld", () => new Set(reguBatches().flatMap(b => b.d.sows)));
// 공태 모돈 = 레규메이트 시작 대상(대표 2027-01-02 ‘공태면 레규가 들어가야 된다’). 재발은 이미 발정이 온 것이라 바로 교배
// 이유하고 발정 시기(이유 뒤 7일)에 교배를 못 한 모돈도 공태. PG600 을 놓았으면 약 듣는 7일을 더 기다림
const EMPTY_D = 8;
function weanEmpty(since) {
  const d = diff(since, REF);
  if (d < EMPTY_D) return false;
  return !(d <= 14 && tdLog(tdKey("horm", `pg|${addDays(since, 7)}`)));
}
const isEmptySow = (s, i) =>
  ((i.stage === "재교배" && i.lastResult === "공태") || (i.stage === "이유" && i.key === "재발공태")) &&
  !s.cullPlan &&
  !reguHeld().has(s.id);
// 번식 탭 ‘공태 모돈’ 칸(대표 2027-01-02)
function vEmpty() {
  const L = activeSows()
    .map(s => [s, statusOf(s)])
    .filter(([s, i]) => isEmptySow(s, i));
  return `<div class="sec-t">${t("공태 모돈")} <span>${L.length}${t("두")}</span></div><div class="panel">${
    L.length
      ? L.map(
          ([s, i]) =>
            `<div class="setrow"><span><button type="button" class="linkbtn" data-a="sowd" data-v="${s.id}"><b>${s.id}</b> ›</button></span><span class="sow-meta">${esc(i.sub)}</span></div>`
        ).join("") +
        `<div class="acts"><button class="act pri" type="button" data-a="reguEmpty">${t("레규 시작")} (${L.length}${t("두")})</button></div>`
      : `<div class="note">${t("레규를 시작할 공태 모돈이 없습니다.")}</div>`
  }</div>`;
}
// 할 일: 오늘 아직 안 먹인 동기화 묶음 (꼭 할 일)
function reguTodos() {
  let it = [];
  try {
    it = reguBatches()
      .filter(b => b.on && !b.todayFed)
      .map(b => ({
        rg: b.r.id,
        label: `${b.day}/${b.d.days}${t("일째")} · ${b.d.sows.length}${t("두")} · ${t("1두")} ${b.d.ml}mL · ${b.d.at}${b.miss.length ? ` · ${t("빠진 날")} ${b.miss.length}${t("일")}` : ""}`,
        sev: b.miss.length || diff0(nowHM(), b.d.at) > reguCfg().late ? "bad" : "warn" // 자정 넘김 없이 분으로(23:30 + 60분이 00:30 이 돼 하루 종일 빨강이던 것)
      }));
  } catch (e) {}
  return [{ k: "regu", t: "레규메이트 급여 (발정동기화)", items: it, act: null }];
}
const sd = x => +x.slice(5, 7) + "/" + +x.slice(8); // 1/4
function vRegu() {
  const B = reguBatches(),
    C = reguCfg();
  let h = `<div class="sec-t">${t("발정동기화 (레규메이트)")} <span><button type="button" class="linkbtn" data-a="reguNew">+ ${t("동기화 시작")}</button></span></div>`;
  if (ui.reguNew) {
    const N = ui.reguNew,
      cand = activeSows().filter(
        s => ["후보", "발정대기", "재발공태"].includes(statusOf(s).key) && !reguSows().has(s.id)
      );
    h += `<div class="panel"><div class="f"><span class="lb">${t("대상")} (${N.sows.length}${t("두")})</span><div class="chipwrap">${cand.map(s => `<button type="button" class="chip wrap ${N.sows.includes(s.id) ? "on" : ""}" data-a="reguPick" data-v="${s.id}">${s.id} <small>${t(statusOf(s).label)}</small></button>`).join("") || `<span class="sow-meta">${t("후보돈·발정 대기·재발 모돈이 없습니다")}</span>`}</div></div>
      <div class="f"><label for="rgStart">${t("시작일 (1일째)")}</label><input type="date" id="rgStart" value="${esc(N.start)}"></div>
      <div class="setrow"><span>${t("1두 급여량")} (mL)</span><input type="number" id="rgMl" value="${N.ml}" min="1" step="0.5" style="width:90px"></div>
      <div class="setrow"><span>${t("매일 급여 시각")}</span><input type="time" id="rgAt" value="${esc(N.at)}"></div>
      <div class="note">${t("끝나는 날")}: ${kDate(addDays(N.start, C.days - 1))} · ${t("발정 예상")}: ${kDate(addDays(N.start, C.days - 1 + C.from))} ~ ${kDate(addDays(N.start, C.days - 1 + C.to))}</div>
      <div class="acts"><button class="act pri" type="button" data-a="reguSave" ${N.sows.length ? "" : "disabled"}>${t("시작")}</button><button class="act" type="button" data-a="reguNew">${t("취소")}</button></div></div>`;
  }
  h += B.length
    ? B.map(b => {
        const pct = Math.min(100, Math.max(0, (b.day / b.d.days) * 100)),
          dd = diff(TODAY, b.est[0]),
          st = b.on
            ? `${b.day}/${b.d.days}${t("일째")}`
            : b.day > b.d.days
              ? `${b.d.stop ? `${t("단약")} ${sd(b.d.stop)}` : t("투여 끝")} · ${t("발정 예상")} ${sd(b.est[0])}~${sd(b.est[1])} <b>${dd > 0 ? "D-" + dd : diff(TODAY, b.est[1]) >= 0 ? t("발정 볼 때") : ""}</b>`
              : `${t("시작 전")}`,
          stopRow = !can("assign")
            ? ""
            : b.d.stop
              ? `<div class="setrow"><span>${t("단약")} ${kDate(b.d.stop)} (${b.d.days}${t("일 먹임")})</span><button class="sbtn" type="button" data-a="reguUnstop" data-v="${b.r.id}">${t("단약 취소")}</button></div>`
              : b.on
                ? `<div class="setrow"><span>${t("단약 (마지막 급여일)")}</span><span><input type="date" id="rgStop-${b.r.id}" value="${b.todayFed ? TODAY : addDays(TODAY, -1)}" min="${b.d.start}" max="${TODAY}" aria-label="${t("마지막 급여일")}"> <button class="sbtn" type="button" data-a="reguStop" data-v="${b.r.id}">${t("단약")}</button></span></div>`
                : "";
        return `<div class="panel rg-b"><div class="setrow"><span><b>${kDate(b.d.start)} ${t("시작")}</b> · ${b.d.sows.length}${t("두")} · ${b.d.ml}mL · ${b.d.at}</span><span>${b.on ? (b.todayFed ? `<span style="color:var(--good)">✓ ${t("오늘 급여")}</span>` : `<button class="act pri" type="button" data-a="reguFeed" data-v="${b.r.id}">${t("급여 완료")}</button>`) : ""}</span></div>
      <div class="prog-bar"><i style="width:${pct}%"></i></div><div class="sow-meta">${st} · ${t("끝나는 날")} ${kDate(b.end)}${b.miss.length ? ` · <b style="color:var(--red)">${t("빠진 날")} ${b.miss.map(x => kDate(x).replace(/\s*\(.*\)/, "")).join(", ")}</b>` : ""}${b.off ? ` · <b style="color:var(--amber)">${t("시각·양 벗어남")} ${b.off}${t("회")}</b>` : ""}</div>
      ${b.day <= b.d.days ? `<div class="setrow"><span>${t("매일 급여 시각")}</span><input type="time" value="${esc(b.d.at)}" data-rgat="${b.r.id}" aria-label="${t("매일 급여 시각")}"></div>` : ""}
      ${stopRow}<div class="sow-meta">${b.d.sows.join(", ")}</div></div>`;
      }).join("")
    : `<div class="note">${t("진행 중인 동기화 그룹이 없습니다. 후보돈·공태 모돈을 한 번에 발정 오게 할 때 씁니다.")}</div>`;
  const MT = mateAt(),
    done = reguGroups()
      .filter(g => addDays(g.data.start, g.data.days - 1) < TODAY && g.data.start >= addDays(TODAY, -365))
      .sort((a, b) => b.data.start.localeCompare(a.data.start));
  if (done.length)
    h += `<div class="sec-t">${t("끝난 동기화 그룹")} <span>${t("최근 1년")}</span></div><div class="panel">${done
      .map(g => {
        const s = reguSummary(g);
        return `<div class="setrow" style="flex-wrap:wrap"><span><b>${kDate(g.data.start)} ${t("시작")}</b> · ${s.n}${t("두")}</span><span class="sow-meta">${t("교배")} ${s.mated}${t("두")} · ${t("임신")} ${s.preg}/${s.checked || "-"}${s.checked ? ` (${Math.round((s.preg / s.checked) * 100)}%)` : ""} · ${t("분만")} ${s.farrow}${t("복")}${s.live != null ? ` · ${t("복당 실산")} ${s.live.toFixed(1)}` : ""}${s.miss || s.off ? ` · <b style="color:var(--amber)">⚠ ${t("급여 빠진 날")} ${s.miss}${t("일")}${s.off ? ` · ${t("벗어남")} ${s.off}${t("회")}` : ""}</b>` : ""}</span></div>`;
      })
      .join("")}</div>`;
  if (can("admin"))
    h +=
      `<div class="setrow"><span>${t("정시 교배 시각")} (${t("4·5일째")})</span><span class="row2" style="gap:6px;flex:none"><input type="time" value="${MT.mateAm}" data-rgset="mateAm"><input type="time" value="${MT.matePm}" data-rgset="matePm"></span></div>` +
      vTaiSet();
  return h;
}
Object.assign(A, {
  // 공태 모돈 [레규 시작]: 공태 모돈을 모두 골라 둔 채로 동기화 시작 칸을 엶
  reguEmpty: () => {
    const sows = activeSows()
      .filter(s => isEmptySow(s, statusOf(s)))
      .map(s => s.id);
    closeSheet();
    ui.reguNew = { sows, start: TODAY, ml: reguCfg().ml, at: reguCfg().at };
    A.tab("breed");
    const el = $("#rgStart");
    if (el) el.closest(".panel").scrollIntoView({ block: "start" });
  },
  reguNew: () => {
    ui.reguNew = ui.reguNew ? null : { sows: [], start: TODAY, ml: reguCfg().ml, at: reguCfg().at };
    render();
  },
  reguPick: v => {
    const L2 = ui.reguNew.sows,
      i = L2.indexOf(v);
    i < 0 ? L2.push(v) : L2.splice(i, 1);
    render();
  },
  reguSave: () => {
    const N = ui.reguNew,
      start = $("#rgStart").value || TODAY,
      ml = +$("#rgMl").value || reguCfg().ml,
      at = $("#rgAt").value || reguCfg().at;
    if (!N.sows.length) return;
    state.regu = { ...(state.regu || {}), ml, at };
    addRecord("동기화", start, { sows: N.sows.slice(), start, ml, at, days: reguCfg().days });
    ui.reguNew = null;
    save();
    render();
    toast(`${t("발정동기화 시작")} · ${N.sows.length}${t("두")}`);
  },
  // 단약(대표 요청 2026-12-31): 정한 기간을 안 채워도 대표·팀장이 ‘단약’이라 하면 그날이 마지막 급여일.
  // days 를 줄여 저장(원래 값 days0) → 할 일·늦음 알림(서버 포함)·발정 예상·정시 교배가 모두 이 날 기준
  reguStop: v => {
    const r = state.records.find(x => x.id === v),
      el = $("#rgStop-" + v),
      last = el && el.value;
    if (!r || !last || last < r.data.start || last > TODAY) return toast(t("마지막 급여일을 골라 주세요"));
    if (!confirm(`${kDate(last)} ${t("을 마지막 급여일로 단약할까요?")}`)) return;
    r.data.days0 = r.data.days0 || r.data.days;
    r.data.days = diff(r.data.start, last) + 1;
    r.data.stop = last;
    save();
    render();
    toast(`${t("단약")} ✓ · ${t("발정 예상")} ${kDate(addDays(last, reguCfg().from))}~`);
  },
  reguUnstop: v => {
    const r = state.records.find(x => x.id === v);
    if (!r || !r.data.stop || !confirm(t("단약을 취소하고 원래 기간으로 되돌릴까요?"))) return;
    r.data.days = r.data.days0 || reguCfg().days;
    delete r.data.stop;
    delete r.data.days0;
    save();
    render();
  },
  reguFeed: v => {
    const b = reguBatches().find(x => x.r.id === v);
    if (!b) return;
    // 먹인 시각은 누른 시각이 아니라 실제로 먹인 시각(대표 요청 2026-12-31: 바로바로 못 누름) — 기본값 = 정한 시각
    const tin = prompt(`${t("먹인 시각")} (${t("예")}: 9, 0930, 15:00)`, nowHM() < b.d.at ? nowHM() : b.d.at);
    if (tin === null) return;
    const now = reguHM(tin);
    if (!now || now > nowHM()) return toast(t("먹인 시각을 다시 넣어 주세요"));
    const late = Math.abs(diff0(now, b.d.at)) > reguCfg().late;
    const ml = prompt(
      `${b.d.sows.length}${t("두")} · ${t("1두 급여량")} (mL)${late ? `\n⚠ ${t("정한 시각")} ${b.d.at} · ${t("먹인 시각")} ${now}` : ""}`,
      String(b.d.ml)
    );
    if (ml === null) return;
    const m = +ml;
    if (!(m > 0)) {
      toast(t("양을 숫자로 넣어 주세요"));
      return;
    }
    addRecord("레규급여", TODAY, {
      batch: v,
      day: b.day,
      ml: m,
      time: now,
      n: b.d.sows.length,
      off: late || m !== b.d.ml
    });
    closeSheet();
    render();
    toast(
      `${t("레규메이트 급여")} ${b.day}/${b.d.days}${t("일째")} ✓${late || m !== b.d.ml ? " · " + t("시각·양 벗어남 기록") : ""}`
    );
  }
});
// ‘9’·‘930’·‘0930’·‘9:30’·‘15’ → "HH:MM" (틀리면 null)
function reguHM(x) {
  const v = String(x || "").replace(/[^0-9:]/g, ""),
    m = v.includes(":") ? v.split(":") : v.length <= 2 ? [v, "0"] : [v.slice(0, -2), v.slice(-2)],
    h = +m[0],
    mi = +m[1];
  if (!v || !(h >= 0 && h < 24 && mi >= 0 && mi < 60)) return null;
  return String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0");
}
function diff0(a, b) {
  const f = x => {
    const [h, m] = x.split(":").map(Number);
    return h * 60 + m;
  };
  return f(a) - f(b);
}
// 할 일 시트·이름
// 기록 글귀
// 번식 탭에 넣기: 사이클 띠 맨 앞 ‘동기화 중’ + 아래 칸

// ---- 정시 교배: 투약 끝 다음 날 = 1일, 4일째 오전·오후, 5일째 오전 3회 (시각은 대표 설정 · 반 팩·한 팩·반 팩 = 1두 2팩, 대표 2027-01-02) ----
// 교배 시각(레규·일반 공통)
const mateAt = () => ({ ...FARM.semen.at, ...(state.regu || {}) });
function reguMating(d) {
  const C = { mateDay: 4, ...mateAt() },
    end = addDays(d.start, d.days - 1),
    T = taiRegu(d), // 배란 유도 주사를 쓰면 정해진 시각에 한 번만
    d1 = addDays(end, C.mateDay),
    d2 = addDays(d1, 1);
  if (T) return [{ n: 1, date: T.ai.date, time: T.ai.time, pk: 1 }];
  return [
    [d1, C.mateAm],
    [d1, C.matePm],
    [d2, C.mateAm]
  ].map(([date, time], i) => ({ n: i + 1, date, time, pk: FARM.semen.dose[i] }));
}
// 급여 늦음 알림 단계: 정한 시각에서 1·4·8·11시간 지나면 1·2·3·4 (먹였으면 0). 서버 Code.gs 의 REGU_STEPS 와 같은 규칙
const REGU_STEPS = [60, 240, 480, 660];
function reguAlertStage(at, now, fed) {
  if (fed) return 0;
  const late = diff0(now, at);
  return REGU_STEPS.filter(m => late >= m).length;
}
// 끝난 동기화 그룹 성적: 교배(투약 끝 뒤 1~10일) · 그 뒤 임신확인 · 분만 · 복당 실산 · 급여 빠진 날·벗어남
function reguSummary(g) {
  const d = g.data,
    end = addDays(d.start, d.days - 1),
    win = [addDays(end, 1), addDays(end, 10)],
    F = reguFeeds(g.id),
    fed = new Set(F.map(x => x.workDate)),
    R = state.records;
  let mated = 0,
    checked = 0,
    preg = 0,
    farrow = 0,
    live = 0;
  d.sows.forEach(s => {
    const m = R.find(r => r.type === "교배" && r.data.sow === s && r.workDate >= win[0] && r.workDate <= win[1]);
    if (!m) return;
    mated++;
    const c = R.filter(r => r.type === "임신확인" && r.data.sow === s && r.workDate > m.workDate).sort((a, b) =>
      a.workDate.localeCompare(b.workDate)
    )[0];
    if (c) {
      checked++;
      if (c.data.result === "임신") preg++;
    }
    const f = R.find(
      r =>
        r.type === "분만" &&
        r.data.sow === s &&
        diff(m.workDate, r.workDate) >= 105 &&
        diff(m.workDate, r.workDate) <= 125
    );
    if (f) {
      farrow++;
      live += +f.data.live || 0;
    }
  });
  let miss = 0;
  for (let k = 0; k < d.days; k++) if (addDays(d.start, k) < TODAY && !fed.has(addDays(d.start, k))) miss++;
  return {
    n: d.sows.length,
    mated,
    checked,
    preg,
    farrow,
    live: farrow ? live / farrow : null,
    miss,
    off: F.filter(x => x.data.off).length
  };
}

// ---- 화면 연결: 정시 교배 할 일 · (레규) 표시 · 정액 주문 · 급여 늦음 빨간 띠 · 끝난 그룹 성적 · 교배 시각 설정 ----
function reguGroups() {
  return recsOf("동기화").slice();
}
// 오늘 할 정시 교배 회차(아직 기록 안 한 것)
function reguMateDue() {
  const out = [];
  reguGroups().forEach(g =>
    reguMating(g.data).forEach(m => {
      if (m.date !== TODAY) return;
      const done = recsOf("교배").some(r => r.data.rg === g.id && r.data.session === m.n);
      if (!done) out.push({ g, m });
    })
  );
  return out;
}
function reguMateTodos() {
  let it = [];
  try {
    it = reguMateDue().map(({ g, m }) => ({
      rgm: g.id + "|" + m.n,
      label: `${t("동기화 그룹 교배")} (${t("레규")}) ${m.n}/${reguMating(g.data).length}${t("회")} · ${doseTxt(m.pk)} · ${g.data.sows.length}${t("두")} · ${m.time}`,
      sev: nowHM() >= m.time ? "bad" : "warn"
    }));
  } catch (e) {}
  return [{ k: "regumate", t: "정시 교배 (레규 동기화 그룹)", items: it, act: null }];
}
// 기존 교배 대상에도 보이되, 정시 교배 날(4·5일째) 앞뒤의 같은 모돈이면 (레규)
function reguMateSows() {
  const s = new Set();
  reguGroups().forEach(g => {
    const M = reguMating(g.data);
    if (TODAY >= addDays(M[0].date, -3) && TODAY <= M[M.length - 1].date) g.data.sows.forEach(x => s.add(x));
  });
  return s;
}
// 정액: 정시 교배 첫날 하루 전(semenBy, 40)부터 첫날 전날까지 그 그룹 두수도 더함 (1두 3회 2팩)
function reguSemen() {
  return reguGroups()
    .map(g => ({ on: reguMating(g.data)[0].date, n: g.data.sows.length }))
    .filter(x => semenBy(x.on) <= TODAY && TODAY < x.on);
}
// 정시 교배 기록: 그룹 모돈 칩(빠진 모돈은 눌러서 빼기) → 회차(1차~3차)로 한 번에
function reguMateSheet(id) {
  const [gid, n] = id.split("|"),
    g = reguGroups().find(x => x.id === gid);
  if (!g) return;
  ui.rgm = ui.rgm && ui.rgm.id === id ? ui.rgm : { id, skip: [] };
  const S = ui.rgm.skip,
    M = reguMating(g.data)[+n - 1];
  $("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sh-hd"><h2>${t("정시 교배")} (${t("레규")}) ${n}/${reguMating(g.data).length}${t("회")} · ${M.time}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd">
    <div class="note"><b>${t("한 두에")} ${doseTxt(M.pk)}</b> · ${t("이번에 교배하지 않은 모돈만 눌러서 빼세요.")}</div><div class="chipwrap">${g.data.sows.map(s => `<button type="button" class="chip wrap ${S.includes(s) ? "" : "on"}" data-a="rgmSkip" data-v="${s}">${s}</button>`).join("")}</div>
    <div class="acts"><button class="act pri" type="button" data-a="rgmSave">${g.data.sows.length - S.length}${t("두")} ${t("교배 기록")}</button></div></div></div></div>`;
}
Object.assign(A, {
  rgmOpen: v => reguMateSheet(v),
  rgmSkip: v => {
    const S = ui.rgm.skip,
      i = S.indexOf(v);
    i < 0 ? S.push(v) : S.splice(i, 1);
    reguMateSheet(ui.rgm.id);
  },
  rgmSave: () => {
    const [gid, n] = ui.rgm.id.split("|"),
      g = reguGroups().find(x => x.id === gid);
    const M = reguMating(g.data)[+n - 1];
    const L2 = g.data.sows.filter(s => !ui.rgm.skip.includes(s));
    // 차수 = 이 그룹에서 이 모돈의 몇 번째 교배(1회를 건너뛰고 2회에 처음 교배해도 ‘1차’ → 분만율·NPD 에 들어감 · 밤 점검 2026-12-02)
    L2.forEach(s => {
      const k = recsOf("교배").filter(r => r.data.rg === gid && r.data.sow === s).length;
      addRecord("교배", TODAY, { sow: s, round: k + 1 + "차", semen: SEMENS[0], rg: gid, session: +n, pk: M.pk });
    });
    ui.rgm = null;
    closeSheet();
    save();
    render();
    toast(`${t("정시 교배")} ${n}${t("차")} · ${L2.length}${t("두")} ✓`);
  }
});
// 급여 늦음: 모든 화면 맨 위 빨간 띠 (1시간 지나면)
AFTER_RENDER.push(() => {
  let b = $("#reguBand");
  const late = me()
    ? reguBatches()
        .filter(x => x.on && !x.todayFed)
        .map(x => [x, reguAlertStage(x.d.at, nowHM(), false)])
        .filter(x => x[1] > 0)
    : [];
  if (late.length) {
    if (!b) {
      b = document.createElement("button");
      b.id = "reguBand";
      b.type = "button";
      b.dataset.a = "tab";
      b.dataset.v = "breed";
      document.querySelector(".app").prepend(b);
    }
    const [x, st] = late[0];
    b.textContent = `⚠ ${t("레규메이트 급여 시각")} ${x.d.at} ${t("지남")} ${Math.floor(diff0(nowHM(), x.d.at) / 60)}${t("시간")} · ${x.d.sows.length}${t("두")}${st >= 3 ? " · " + t("대표 확인 필요") : ""} — ${t("12시간 넘기지 마세요")}`;
  } else if (b) b.remove();
});
setInterval(() => {
  if (me() && reguBatches().some(x => x.on && !x.todayFed)) render();
}, 5 * 60e3);
// 번식 탭: 끝난 동기화 그룹 성적(최근 1년) + 정시 교배 시각 설정(대표)
// 진행 중인 동기화 그룹의 매일 급여 시각 바꾸기(대표 요청 2026-12-22) — 그 뒤 할 일·늦음 경고·서버 디스코드 알림이 새 시각 기준. 이미 한 급여 기록의 ‘벗어남’ 판정은 그대로
document.addEventListener("change", e => {
  const id = e.target.dataset && e.target.dataset.rgat,
    r = id && state.records.find(x => x.id === id),
    v = r && e.target.value;
  if (!v || v === r.data.at) return;
  r.data.at = v;
  state.regu = { ...(state.regu || {}), at: v };
  save();
  render();
  toast(`${t("급여 시각")} ${v} ${t("저장했습니다")}`);
});
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.rgset;
  if (k) {
    state.regu = { ...(state.regu || {}), [k]: e.target.value };
    save();
    toast(t("저장했습니다"));
  }
});
// 현황판 카드: 동기화 그룹(레규메이트) — 급여 진행(일째·오늘 급여·빠짐·시각 벗어남) → 끝나면 정시 교배 3회 진행·발정 예상
DASH_P.regu = () => {
  const B = reguBatches(),
    now = nowHM();
  if (!B.length)
    return [
      t("동기화 그룹 (레규)"),
      t("진행 중인 그룹 없음"),
      `<div class="d-mu">${t("진행 중인 동기화 그룹이 없습니다")}</div>`
    ];
  const rows = B.map(b => {
    const d = b.d,
      M = reguMating(d),
      done = M.filter(m => recsOf("교배").some(r => r.data.rg === b.r.id && r.data.session === m.n)).length;
    const head = `<div class="rg-h">${sd(d.start)}~ · ${d.sows.length}${t("두")}</div>`;
    if (b.on) {
      const st = reguAlertStage(d.at, now, b.todayFed),
        fed = b.todayFed
          ? `<span style="color:var(--good)">✓ ${t("오늘 급여")}</span>`
          : `<span style="color:${st ? "var(--red)" : "var(--amber)"}">${st ? "⚠ " : ""}${t("오늘 급여 전")} · ${d.at}</span>`;
      return `${head}<div class="d-bar"><span>${t("급여")}</span><div class="d-track"><div class="d-fill" style="width:${(b.day / d.days) * 100}%;background:var(--good)"></div></div><span class="d-v"><b>${b.day}</b>/${d.days}</span></div>
      <div class="d-mu">${fed}${b.miss.length ? ` · <span style="color:var(--red)">${t("빠짐")} ${b.miss.length}${t("일")}</span>` : ""}${b.off ? ` · ${t("시각·양 벗어남")} ${b.off}` : ""} · ${t("정시 교배")} ${sd(M[0].date)}</div>`;
    }
    const nx = M.find(m => !recsOf("교배").some(r => r.data.rg === b.r.id && r.data.session === m.n));
    return `${head}<div class="d-bar"><span>${t("교배")}</span><div class="d-track"><div class="d-fill" style="width:${(done / M.length) * 100}%;background:var(--accent,#2b8a3e)"></div></div><span class="d-v"><b>${done}</b>/${M.length}</span></div>
    <div class="d-mu">${t("급여 끝")} ${sd(b.end)}${b.miss.length ? ` · <span style="color:var(--red)">${t("빠짐")} ${b.miss.length}${t("일")}</span>` : ""} · ${nx ? `${t("다음 교배")} ${sd(nx.date)} ${nx.time} (${nx.n}${t("차")})` : t("정시 교배 끝")} · ${t("발정 예상")} ${sd(b.est[0])}~${sd(b.est[1])}</div>`;
  });
  return [
    t("동기화 그룹 (레규)"),
    `${B.filter(b => b.on).length}${t("그룹 급여 중")}`,
    `<div class="d-bars rg-bars">${rows.join("")}</div>`
  ];
};
// 레규 대상이 없으면 카드를 한 줄로 작게("없음") — 있으면 위 카드 그대로
DASH_MIN.regu = () => !reguBatches().length; // 그룹이 없으면 한 줄 '없음' 카드
