/* ================= 요일표 (대표 요청 2026-12-31) =================
   ‘오늘은 목요일, 이유하는 날입니다’ — 비슷한 일을 요일로 묶어 훈련. 요일은 FARM.week(05) ← state.wk(대표가 요일표 화면에서 바꿈)
   날짜 계산은 여기 한 곳: weanOn·mateOn·litOn·bvaxOn·moveinOn·moveSteps (할 일·달력·현황판이 같이 씀)
 아래쪽: 정시 수정 호르몬 주사(state.tai, 설명서 기준, 기본 켜짐) */
const WK_NAMES = ["월", "화", "수", "목", "금", "토", "일"];
const wkD = k => (state.wk || {})[k] || FARM.week[k] || []; // horm 은 요일 없이 주사 날에만
const wkNo = d => diff(weekStart(d), d) + 1;
// d 부터 그날 포함, 그 일을 하는 가장 가까운 요일
function wkOn(k, d) {
  for (let i = 0; i < 7; i++) if (wkD(k).includes(wkNo(addDays(d, i)))) return addDays(d, i);
  return d;
}
const weanOn = f => addDays(weekStart(f), CFG.weanDay + wkD("wean")[0] - 1); // 분만한 주의 3주 뒤(CFG.weanDay) 그 요일
const mateOn = w => {
  const P = taiWean(w); // 정시 수정을 쓰면 주사 다음 날
  return P ? P.ai.date : wkOn("mate", addDays(w, CFG.weanMateLimit - 1));
};
const moveinOn = due => addDays(weekStart(due), -7 + wkD("movein")[0] - 1); // 분만 예정 전주
// 격주 백신(대표 2026-12-31): 돈군을 미루고 당겨 두 주치 약 100두를 한 번에. 어린 쪽 주에 맞추고, 쉬는 주에 걸리면 일주일 뒤로(1·2차 간격 14일 그대로)
const vaxBi = () => ({ ...FARM.vaxBi, ...((state.wk || {}).bi || {}) });
const vaxWeek = d => !vaxBi().on || diff(weekStart(vaxBi().week), weekStart(d)) % 14 === 0; // 백신 놓는 주인지
// 태어난 날 → 돈군 열쇠(월요일). 묶는 기간이면 앞 주는 뒤 주 돈군에 합침. 주기를 바꿔도 이미 태어난 돈군은 그대로(log)
function batchKey(d) {
  const k = weekStart(d),
    r = (vaxBi().log || []).filter(x => x.from <= k).pop();
  return r && r.on && diff(weekStart(r.week), k) % 14 ? addDays(k, 7) : k;
}
function bvaxOn(k, p) {
  const d = wkOn(p.day <= 28 ? "vaxA" : "vaxB", addDays(k, p.day + (vaxWeek(k) ? 0 : 7)));
  return vaxWeek(d) ? d : addDays(d, 7);
}
// 새끼 처치: 2~3일째 안에 처치 요일이 있으면 그날, 없으면 3일째(포세리스를 3일령 안에)
function litOn(f, v) {
  const x = wkOn("lit", addDays(f, v.day - 1));
  return x <= addDays(f, v.day) ? x : addDays(f, v.day);
}
// 분만 전 모돈 백신: 매주면 정한 주에서 가장 가까운 백신 요일.
// 격주면 분만 주에서 세고, 미뤘을 때 마지막(2주 전) 백신이 분만에 너무 붙는 모돈은 미루지 않고 일주일 당김
function lateOn(due, v) {
  if (!vaxBi().on) return wkOn("vaxB", addDays(due, -v.wk * 7 - 3));
  const on = w => addDays(weekStart(due), -w * 7 + wkD("vaxB")[0] - 1),
    d = on(v.wk);
  if (vaxWeek(d)) return d;
  return addDays(d, vaxWeek(on(Math.min(...FARM.vax.late.map(x => x.wk)))) ? 7 : -7);
}
// 분만 유도제: 정한 요일에 임신 113일이 지난 모돈만 · 대표에게만 보임(대표 2026-12-31)
function induceTodos() {
  const it = [];
  if (can("admin") && wkD("induce").includes(wkNo(REF)))
    activeSows().forEach(s => {
      const i = statusOf(s);
      if (i.stage !== "임신" || diff(i.mate, REF) < FARM.induceDay) return;
      it.push({
        s,
        i,
        label: `${t("임신")} ${diff(i.mate, REF)}${t("일")} · ${t("분만 예정")} ${kDate(addDays(i.mate, CFG.gest))}`,
        sev: "warn"
      });
    });
  return [{ k: "induce", t: "분만 유도제 (대표)", items: it, act: null }];
}
// 돈군이 다음 돈사로 가는 날 (분만사 → 인큐베이터는 이유 날 같이 하므로 뺌)
function moveSteps(k) {
  const S = state.cfg.stage,
    out = [];
  let a = 0;
  S.forEach(([n, w], i) => {
    a += w;
    if (i && S[i + 1])
      out.push({ from: n, to: S[i + 1][0], on: addDays(k, a * 7 + wkD("move")[0] - 1), key: `${k}|${S[i + 1][0]}` });
  });
  return out;
}
function moveTodos() {
  const it = [];
  liveBatches().forEach(b =>
    moveSteps(b.k).forEach(m => {
      const late = diff(m.on, REF);
      if (late < 0 || late > 6) return;
      const lg = tdLog(tdKey("move", m.key));
      if (lg && localDateOf(lg.at) !== TODAY) return;
      if (
        recsOf("이동").some(r => r.data.from === m.from && r.data.to === m.to && Math.abs(diff(m.on, r.workDate)) <= 3)
      )
        return;
      const n = bHeads(b, bAge(b));
      it.push({
        mv: { ...m, b, n },
        label: `${bAge(b)}${t("주령")} · ${n}${t("두")} · ${kDate(m.on)}`,
        sev: late > 1 ? "bad" : "warn"
      });
    })
  );
  return [{ k: "move", t: "돈군 옮기기", items: it, act: null }];
}

// ---- 요일별 일 ---- kinds: 할 일 묶음 · rec: 오늘 기록이 있으면 ‘했어요’ · 둘 다 없으면 직접 ‘했어요’를 누르는 일
const WK_JOBS = [
  {
    k: "mate",
    n: "교배·임신 확인",
    say: "교배하는 날",
    boss: 1, // 교배는 대표가 직접(대표 2026-12-31)
    kinds: ["regumate", "mate", "mate2", "remate", "ret"],
    rec: ["교배", "임신확인"],
    how: "웅돈을 붙여 발정을 확인하고, 가만히 서 있는 모돈부터 교배합니다. 교배한 지 3주 된 모돈은 다시 발정이 왔는지 봅니다."
  },
  {
    k: "horm",
    n: "호르몬 주사",
    say: "호르몬 주사 놓는 날",
    boss: 1,
    kinds: ["horm"],
    how: "할 일에 나온 약·모돈·시각을 확인하고 놓습니다. 배란 유도 주사를 놓은 모돈은 적힌 시각에 한 번 교배합니다."
  },
  {
    k: "lit",
    n: "새끼 처치",
    say: "새끼 처치하는 날",
    kinds: ["lit"],
    how: "가나비강·바이트릴·단미·포세리스·거세를 한 번에 합니다. 견치는 하지 않습니다. 아픈 새끼는 건너뛰고 팀장에게 알립니다."
  },
  {
    k: "vaxA",
    n: "젖먹이 백신",
    say: "젖먹이 백신 놓는 날",
    both: 1, // 대표와 직원이 같이
    kinds: ["bvax"],
    pick: it => it.v.p.day <= 28,
    how: "할 일에 나온 백신 이름과 두수를 확인하고 놓습니다. 한 돈방이 끝나면 주사침을 바꿉니다."
  },
  {
    k: "move",
    n: "돈군 옮기기",
    say: "돈군 옮기는 날",
    kinds: ["move"],
    rec: ["이동"],
    how: "나이 많은 돈군부터 옮겨 앞자리를 비웁니다. 옮긴 두수를 세어 이동 기록에 넣습니다."
  },
  {
    k: "movein",
    n: "분만사 입식",
    say: "분만사 입식하는 날",
    both: 1,
    kinds: ["movein"],
    how: "다음 주에 분만할 모돈을 깨끗이 씻고 말린 분만틀로 옮깁니다. 물이 나오는지 확인합니다."
  },
  {
    k: "induce",
    n: "분만 유도제",
    say: "분만 유도제 놓는 날",
    boss: 1,
    kinds: ["induce"],
    how: "임신 113일이 지난 모돈만 목록에 나옵니다. 목록에 없는 모돈은 놓지 않고 자연 분만을 기다립니다. 약과 양은 약 설명서대로 합니다."
  },
  {
    k: "books",
    n: "기록 정리",
    say: "기록 정리하는 날",
    boss: 1,
    how: "빠진 기록을 채우고, 돈사별 두수와 약·사료 재고를 맞춥니다. 내일 이유할 모돈과 분만할 모돈을 확인합니다."
  },
  {
    k: "wean",
    n: "이유",
    say: "이유하는 날",
    kinds: ["wean"],
    rec: ["이유"],
    how: "새끼 두수를 세어 이유 기록에 넣고 인큐베이터로 옮깁니다. 모돈은 교배사로 옮깁니다."
  },
  {
    k: "farrow",
    n: "분만 돌보기",
    say: "분만하는 날",
    kinds: ["farrow"],
    rec: ["분만"],
    how: "난산이 없는지 자주 보고, 갓 난 새끼를 말려 초유를 먹입니다. 총산·사산 두수를 분만 기록에 넣습니다."
  },
  {
    k: "vaxB",
    n: "큰 새끼·모돈 백신",
    say: "큰 새끼·모돈 백신 놓는 날",
    kinds: ["bvax", "svax"],
    pick: it => !it.b || it.v.p.day > 28,
    how: "할 일에 나온 백신 이름과 두수를 확인하고 놓습니다. 한 돈방이 끝나면 주사침을 바꿉니다."
  },
  {
    k: "wash",
    n: "빈 분만틀 세척",
    say: "분만틀 씻는 날",
    how: "어제 비운 분만틀의 똥과 사료를 치우고, 물로 씻은 뒤 말립니다."
  },
  {
    k: "clean",
    n: "소독",
    say: "소독하는 날",
    rec: ["소독"],
    how: "씻어서 말린 자리와 통로를 소독합니다. 끝나면 ‘했어요’를 누릅니다."
  }
];
const wkRun = (k, d) => !["vaxA", "vaxB"].includes(k) || vaxWeek(d); // 백신 쉬는 주에는 백신 일이 없음
const wkOne = ["move", "movein", "wean", "induce"]; // 요일이 하나뿐인 일
const wkWho = j => (j.boss ? t("대표") : j.both ? t("같이") : "");
const wkJobs = () => WK_JOBS.filter(j => !j.boss || can("admin"));
const wkKey = k => `wk|${TODAY}|${k}`;
// 쉬는 사람 (요일 번호)
const wkOff = d =>
  FARM.off.staff.includes(d)
    ? t("직원 쉬는 날 · 기본 관리는 대표가 합니다")
    : FARM.off.boss.includes(d)
      ? t("대표 쉬는 날")
      : "";
// 오늘 그 일의 상태: 남은 할 일 묶음 · 남은 개수 · 했는지
function wkState(j) {
  let left = 0,
    all = 0,
    open = null;
  const who = []; // 어느 모돈·돈군인지
  buildTodos().forEach(x => {
    if (!(j.kinds || []).includes(x.k)) return;
    const I = j.pick ? x.items.filter(j.pick) : x.items,
      l = I.filter(it => !tdLog(tdKey(x.k, itemTarget(it)))).length;
    all += I.length;
    I.forEach(it => {
      const w = itemShort(it);
      if (!tdLog(tdKey(x.k, itemTarget(it))) && !who.includes(w)) who.push(w);
    });
    left += l;
    if (l && !open) open = x.k;
  });
  const lg = tdLog(wkKey(j.k)),
    rec = (j.rec || []).reduce((s, y) => s + recsOf(y).filter(r => r.workDate === TODAY).length, 0);
  return { left, all, open, who, lg, done: !left && (!!lg || rec > 0 || all > 0), manual: !j.kinds };
}
function dayCard() {
  const wd = wkNo(TODAY),
    J = wkJobs()
      .map(j => ({ j, s: wkState(j), on: wkD(j.k).includes(wd) && wkRun(j.k, TODAY) }))
      .filter(x => x.on || x.s.left)
      .sort((a, b) => b.on - a.on),
    main = J.filter(x => x.on);
  const say = main.length ? main.map(x => t(x.j.say)).join(" · ") : t("기본 관리만 하는 날"),
    left = J.filter(x => !x.s.done && (x.s.left || (x.on && x.s.manual))).length;
  let h;
  if (ROOKIE)
    h = `<div class="sec-t">${t("오늘은")} ${t(WK_NAMES[wd - 1] + "요일")} <button type="button" data-a="tab" data-v="week">${t("한 주 보기")} ›</button></div><div class="panel wkcard"><div class="wk-say">${say}</div>`;
  else {
    // 일반 홈: 한 줄만 보이고 누르면 펼침(대표 2027-01-01 ‘그날 할 일을 딱 이렇게 하는 게 좀 그렇다’)
    h = `<div class="wkcard mini" data-tagme="1"><button type="button" class="wk-line" data-a="wkOpen" aria-expanded="${!!ui.wkOpen}"><i>${t(WK_NAMES[wd - 1])}</i><span>${say}</span>${left ? `<b>${t("남은 일")} ${left}</b>` : J.some(x => x.s.done) ? `<b class="ok">✓</b>` : ""}<em>${ui.wkOpen ? "▴" : "▾"}</em></button>`;
    if (!ui.wkOpen) return h + "</div>";
  }
  h += J.map(({ j, s, on }, i) => {
    const op = ui.wkHow === j.k,
      st = s.done
        ? `<span class="wk-ok">✓ ${t("했어요")}${s.lg ? ` · ${esc(pName(s.lg.user))}` : ""}</span>`
        : s.left
          ? `<span>${t("남은 일")} ${s.left}${on || !wkD(j.k).length ? "" : ` · ${t("밀린 일")}`}</span>`
          : s.manual
            ? `<span>${t("아직")}</span>`
            : `<span>${t("앱에 넣은 대상 없음")}</span>`,
      go = s.left
        ? `<button class="act pri" type="button" data-a="todo" data-v="${s.open}">${t("하기")}</button>`
        : (s.manual || !s.all) && !(s.lg && !can("edit", s.lg)) // 앱에 대상이 없어도 실제로 했으면 표시(대표 2027-01-02)
          ? `<button class="act ${s.lg ? "" : "pri"}" type="button" data-a="wkDone" data-v="${j.k}">${s.lg ? t("취소") : t("했어요")}</button>`
          : "";
    return `<div class="wk-row ${s.done ? "done" : ""}"><b class="wk-n">${i + 1}</b><div class="wk-t"><b>${t(j.n)}${wkWho(j) ? ` <i class="wk-b">${wkWho(j)}</i>` : ""}</b><small>${st}</small>${s.who.length ? `<small class="wk-who">${esc(s.who.slice(0, 5).join(", "))}${s.who.length > 5 ? " …" : ""}</small>` : ""}</div><button class="act" type="button" data-a="wkHow" data-v="${j.k}" aria-expanded="${op}">${t("방법")}</button>${go}</div>${op ? `<div class="wk-how">${t(j.how)}</div>` : ""}`;
  }).join("");
  if (wkOff(wd)) h += `<div class="wk-off">🌙 ${wkOff(wd)}</div>`;
  return (
    h +
    (ROOKIE
      ? `<div class="note">${t("매일: 아침 점검 · 사료 확인 · 폐사 확인")}</div>`
      : `<button type="button" class="wk-more" data-a="tab" data-v="week">${t("한 주 보기")} ›</button>`) +
    "</div>"
  );
}
function vWeek() {
  if (ui.wkEdit && wkBoss()) return vWeekSet();
  const wd = wkNo(TODAY);
  let h = `<div class="pagehd"><button class="back" type="button" data-a="tab" data-v="home">‹ ${t("홈")}</button><h2>${t("요일표")}</h2></div>`;
  if (vaxBi().on)
    h += `<div class="panel wk-day"><b>${t(vaxWeek(TODAY) ? "이번 주는 백신 놓는 주" : "이번 주는 백신 쉬는 주")}</b><div>${t("다음 백신 주")}: ${kDate(addDays(weekStart(TODAY), vaxWeek(TODAY) ? 14 : 7))}~</div></div>`;
  const days = WK_NAMES.map((n, i) => {
    const J = WK_JOBS.filter(j => wkD(j.k).includes(i + 1) && wkRun(j.k, TODAY));
    return `<div class="panel wk-day ${i + 1 === wd ? "on" : ""}"><b>${t(n + "요일")}${i + 1 === wd ? ` · ${t("오늘")}` : ""}</b><div>${J.map(j => t(j.n) + (wkWho(j) ? `(${wkWho(j)})` : "")).join(" · ") || t("기본 관리만 하는 날")}</div>${wkOff(i + 1) ? `<div class="wk-off">🌙 ${wkOff(i + 1)}</div>` : ""}</div>`;
  }).join("");
  h += pcW("pc-week", days);
  h += `<div class="note">${t("매일: 아침 점검 · 사료 확인 · 폐사 확인")}</div>`;
  // 직원은 그날 할 일만, 대표는 아래 버튼 안에서 요일·백신 주기를 바꿈 (대표 2027-01-01)
  if (wkBoss())
    h += `<button class="act" type="button" data-a="wkEdit" data-v="1" style="width:100%;padding:15px;font-size:16px;margin-top:6px">⚙ ${t("요일·백신 주기 바꾸기")} ›</button>`;
  return h;
}
const wkBoss = () => can("admin") && !ROOKIE;
function vWeekSet() {
  const h = `<div class="pagehd"><button class="back" type="button" data-a="wkEdit" data-v="">‹ ${t("요일표")}</button><h2>${t("요일·백신 주기 바꾸기")}</h2></div>`;
  return (
    h +
    `<div class="sec-t">${t("백신 주기")}</div><div class="panel"><div class="chipwrap">${[
      ["", "매주"],
      ["0", "격주 · 이번 주부터"],
      ["7", "격주 · 다음 주부터"]
    ]
      .map(
        ([v, n]) =>
          `<button type="button" class="chip wrap ${(vaxBi().on ? (vaxWeek(TODAY) ? "0" : "7") : "") === v ? "on" : ""}" data-a="wkBi" data-v="${v}">${t(n)}</button>`
      )
      .join(
        ""
      )}</div><div class="note">${t("두 주에 태어난 새끼를 한 돈군(약 100두)으로 묶어 같은 날 놓습니다. 모돈 백신은 분만에 너무 가까워지면 일주일 당깁니다.")}</div></div><div class="sec-t">${t("요일 바꾸기")}</div><div class="panel">` +
    WK_JOBS.filter(j => FARM.week[j.k])
      .map(
        j =>
          `<div class="f"><span class="lb">${t(j.n)}</span><div class="chipwrap">${WK_NAMES.map((n, i) => `<button type="button" class="chip wrap ${wkD(j.k).includes(i + 1) ? "on" : ""}" data-a="wkSet" data-v="${j.k}" data-k="${i + 1}">${t(n)}</button>`).join("")}</div></div>`
      )
      .join("") +
    `</div>`
  );
}

// ---- 정시 수정 호르몬 주사 ----
// 유럽 허가 설명서(포셉탈 4µg/mL) 기준: 2.5mL · 이유 83~89시간 뒤 / 레규메이트 마지막 급여 115~120시간 뒤 → 30~33시간 뒤 한 번 수정
// 레규메이트 뒤 사용은 설명서가 후보돈만이라 그룹이 모두 후보돈일 때만 · PG600(5mL)은 이유 뒤 발정이 안 온 모돈에게만 — 이유 7일 뒤(대표 쉬는 금요일 전날), 3~7일 뒤 발정
const TAI0 = { on: true, since: "2026-12-31", drug: "포셉탈", ml: 2.5, weanAt: "16:00" },
  TAI_H = { wean: 88, regu: 118, ai: 30.5 };
const taiCfg = () => ({ ...TAI0, ...(state.tai || {}) });
const taiFor = day => {
  const T = taiCfg();
  return T.on && day >= T.since ? T : null; // 켜기 전에 이미 지나간 묶음은 바꾸지 않음
};
// 날짜·시각에서 h시간 뒤
function hrsOn(d, hm, h) {
  const [H, M] = hm.split(":").map(Number),
    x = H * 60 + M + Math.round(h * 60),
    r = ((x % 1440) + 1440) % 1440;
  return { date: addDays(d, Math.floor(x / 1440)), time: pad(Math.floor(r / 60)) + ":" + pad(r % 60) };
}
// 주사 시각과 수정 시각 (안 쓰면 null)
function taiPlan(d, hm, h) {
  const s = hrsOn(d, hm, h);
  return taiFor(s.date) ? { shot: s, ai: hrsOn(s.date, s.time, TAI_H.ai) } : null;
}
const taiWean = w => taiPlan(w, taiCfg().weanAt, TAI_H.wean);
function taiRegu(d) {
  if (!taiCfg().on || !(d.sows || []).length || !d.sows.every(x => (state.sows.find(s => s.id === x) || {}).gilt))
    return null;
  const end = addDays(d.start, d.days - 1),
    f = recsOf("레규급여").find(
      r => r.workDate === end && r.data.time && reguGroups().some(g => g.id === r.data.batch && g.data === d)
    );
  return taiPlan(end, f ? f.data.time : d.at || reguCfg().at, TAI_H.regu);
}
function hormPlan() {
  const C = taiCfg(),
    out = [];
  if (!C.on) return out;
  const live = {},
    inG = new Set(),
    W = {},
    no = {},
    put = (id, title, P, sows) => {
      if (P && sows.length)
        out.push({
          key: `${id}|ov`,
          name: `${C.drug} ${C.ml}mL`,
          title,
          on: P.shot.date,
          time: P.shot.time,
          ai: P.ai,
          sows
        });
    };
  activeSows().forEach(s => (live[s.id] = s));
  reguGroups().forEach(g => {
    const end = addDays(g.data.start, g.data.days - 1);
    if (addDays(end, 14) >= REF) g.data.sows.forEach(x => inG.add(x));
    put(
      g.id,
      `${t("레규메이트 끝")} ${kDate(end)}`,
      taiRegu(g.data),
      g.data.sows.filter(x => live[x] && !live[x].cullPlan)
    );
  });
  Object.values(live).forEach(s => {
    const i = statusOf(s);
    if (i.stage !== "이유" || s.cullPlan || inG.has(s.id) || isEmptySow(s, i)) return;
    (W[i.since] = W[i.since] || []).push(s.id);
    const on = addDays(i.since, 7);
    if (on >= C.since) (no[on] = no[on] || []).push(s.id);
  });
  Object.entries(W).forEach(([d, a]) => put("wean|" + d, `${t("이유")} ${kDate(d)}`, taiWean(d), a.sort()));
  Object.entries(no).forEach(([d, a]) =>
    out.push({ key: `pg|${d}`, name: "PG600 5mL", title: t("이유 뒤 발정이 안 온 모돈"), on: d, sows: a.sort(), pg: 1 })
  );
  return out;
}
function hormTodos() {
  const it = [];
  hormPlan().forEach(p => {
    const late = diff(p.on, REF);
    if (late < 0 || late > 1) return;
    const lg = tdLog(tdKey("horm", p.key));
    if (lg && localDateOf(lg.at) !== TODAY) return;
    it.push({
      hz: p,
      label: `${p.title} · ${kDate(p.on)}${p.time ? " " + p.time : ""}${p.ai ? ` → ${t("교배")} ${kDate(p.ai.date)} ${p.ai.time} ${t("한 번")}` : ""}${late ? ` · ${t("시각 지남")}` : ""}`,
      sev: late ? "bad" : "warn"
    });
  });
  return [{ k: "horm", t: "호르몬 주사 (정시 수정)", items: it, act: null }];
}
function vTaiSet() {
  const C = taiCfg(),
    P = hrsOn(TODAY, C.weanAt, TAI_H.wean),
    Q = hrsOn(P.date, P.time, TAI_H.ai);
  return `<div class="sec-t">${t("정시 수정 호르몬 주사")}</div><div class="panel"><div class="setrow"><span><b>${t("주사 할 일 띄우기")}</b><br><small class="sow-meta">${t("약 설명서 기준입니다. 약이 없으면 끄세요.")}</small></span><button class="act ${C.on ? "pri" : ""}" type="button" data-a="taiTog">${C.on ? t("켜짐") : t("꺼짐")}</button></div>
    <div class="setrow"><span>${t("배란 유도 약")}</span><input type="text" value="${esc(C.drug)}" data-tai="drug" aria-label="${t("배란 유도 약")}" style="width:150px"></div>
    <div class="setrow"><span>${t("모돈을 떼는 시각 (이유)")}</span><input type="time" value="${C.weanAt}" data-tai="weanAt" aria-label="${t("모돈을 떼는 시각 (이유)")}"></div>
    <div class="note">${t("이유")}: ${diff(TODAY, P.date)}${t("일 뒤")} ${P.time} ${t("주사")} ${C.ml}mL → ${diff(TODAY, Q.date)}${t("일 뒤")} ${Q.time} ${t("수정")} ${t("한 번")}</div>
    <div class="note">${t("유럽 설명서 기준: 이유 83~89시간 뒤, 후보돈은 레규메이트 마지막 급여 115~120시간 뒤에 주사하고 30~33시간 뒤 한 번 수정합니다. 국내 제품 설명서와 다르면 그쪽을 따르세요.")}</div>
    <div class="note">${t("PG600은 이유 뒤 발정이 안 온 모돈에게만 놓습니다.")}</div></div>`;
}
document.addEventListener("change", e => {
  const k = e.target.dataset && e.target.dataset.tai,
    v = k && e.target.value.trim();
  if (!v || !can("admin")) return;
  state.tai = { ...(state.tai || {}), [k]: v };
  save();
  render();
  toast(t("저장했습니다"));
});
Object.assign(A, {
  wkOpen: () => {
    ui.wkOpen = !ui.wkOpen;
    render();
  },
  wkHow: v => {
    ui.wkHow = ui.wkHow === v ? "" : v;
    render();
  },
  wkDone: v => {
    const k = wkKey(v);
    state.todoLog = state.todoLog || {};
    if (state.todoLog[k]) delete state.todoLog[k];
    else state.todoLog[k] = { memo: "", user: state.user, uid: ME, at: new Date().toISOString() };
    save();
    render();
  },
  wkEdit: v => {
    ui.wkEdit = !!v && wkBoss();
    render();
    window.scrollTo(0, 0);
  },
  wkSet: (v, el) => {
    if (!can("admin")) return;
    const d = +el.dataset.k,
      cur = wkD(v),
      nx = wkOne.includes(v) ? [d] : cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d].sort();
    if (!nx.length) return toast(t("요일을 하나는 골라야 합니다"));
    state.wk = { ...(state.wk || {}), [v]: nx };
    save();
    keepScroll(render);
    const nm = L => L.map(x => t(WK_NAMES[x - 1])).join("·");
    toast(`${t((WK_JOBS.find(j => j.k === v) || {}).n || "")}: ${nm(cur)} → ${nm(nx)}`);
  },
  wkBi: v => {
    if (!can("admin")) return;
    const from = addDays(weekStart(TODAY), 7),
      bi = v === "" ? { on: false, week: vaxBi().week } : { on: true, week: addDays(weekStart(TODAY), +v) };
    const log = [...(vaxBi().log || []).filter(x => x.from < from), { from, ...bi }];
    state.wk = { ...(state.wk || {}), bi: { ...bi, log } };
    save();
    render();
  },
  mvIn: v => {
    const x = moveTodos()[0].items.find(i => i.mv.key === v);
    if (x) openInput("이동", { fv: { from: x.mv.from, to: x.mv.to, n: x.mv.n } });
  },
  taiTog: () => {
    if (!can("admin")) return;
    const C = taiCfg();
    if (!C.on && !confirm(t("켜면 오늘부터 주사 할 일이 뜨고 교배는 정해진 시각 한 번으로 바뀝니다. 켤까요?"))) return;
    state.tai = { ...(state.tai || {}), on: !C.on, since: C.on ? C.since : TODAY };
    save();
    render();
  }
});
