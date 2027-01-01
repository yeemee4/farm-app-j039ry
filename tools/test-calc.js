// 핵심 계산 정답 시험: node tools/test-calc.js
// 작은 예제를 손으로 계산한 정답(주석)과 앱 계산을 비교한다. 오늘 = 2026-11-02(월) 09:00 한국 시각으로 고정.
// 다루는 것: 사료 배송 달력 · 벌크 이송차 · 포대 주문 · PSY·분만율·복당 실산 · NPD · 도태 후보
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), PAGE = path.join(ROOT, process.env.PAGE || "test/index.html");
const GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
const T = [];
const t = (name, fn, want) => T.push([name, fn, want]);

// ---------- 1. 사료 배송 달력 (CLAUDE.md: 다음 날 오전 도착 · 일요일 주문·배송 없음 · 토 → 월 · 금 오전 → 토 · 오전 마감 12:00 · 공휴일) ----------
// 11/2 월 · 11/6 금 · 11/7 토 · 11/8 일
t("배송: 월 오전 → 화", () => arriveOf("2026-11-02", false), "2026-11-03");
t("배송: 금 오전 → 토", () => arriveOf("2026-11-06", false), "2026-11-07");
t("배송: 토 오전 → 월", () => arriveOf("2026-11-07", false), "2026-11-09");
t("배송: 금 오후(마감 뒤) = 토 주문 → 월", () => arriveOf("2026-11-06", true), "2026-11-09");
t("배송: 토 오후 = 월 주문 → 화", () => arriveOf("2026-11-07", true), "2026-11-10");
t("배송: 수요일 공휴일이면 화 주문 → 목, 수는 주문 불가", () => {
  state.feedHoli = ["2026-11-04"];
  const r = [arriveOf("2026-11-03", false), canOrder("2026-11-04")];
  state.feedHoli = [];
  return r;
}, ["2026-11-05", false]);
// 주말 전 주문 표시: 월 오후(마감 12:00 지남)에 주문 = 화 주문 → 수 도착 → 주말 아님 · 월 오전 → 화 도착 아님 · 토 주문 → 주말(월 도착)
t("배송: 평일 오후 주문은 '주말 전 주문'이 아님", () => [feedWk("2026-11-02", "2026-11-04", true), feedWk("2026-11-02", "2026-11-03", false), feedWk("2026-11-07", "2026-11-09", false)], [false, false, true]);

// ---------- 2. 벌크 이송차 (도착 아침에 0.5일치 남아야 · 가장 급한 빈 마감일에 한 차 · 빈마다 min(빈 용량, 14일분) · 500kg 단위 · 최소 6t) ----------
// 빈 A: 용량 4,200 · 하루 300 · 지금 900 → j일 아침 900−300j ≥ 150 → j ≤ 2 → 화(11/3) 주문·수 도착이 마감
// 빈 B: 용량 8,500 · 하루 400 · 지금 4,000 → j ≤ 9 → 다음 주 화(11/10) 주문이 마감
// 차 1대: 화 주문 · 수 도착(2일 뒤). A 도착 때 300 남음 → min(4200, 14×300=4200) − 300 = 3,900 → 3,500
//         B 도착 때 3,200 → min(8500, 14×400=5600) − 3,200 = 2,400 → 2,000 · 합계 5,500 → 최소 6t 미달 표시
const P = (f, cap, use, kg) => ({ f, bin: { cap }, kg, avg4: use, need: Array(56).fill(use) });
t("벌크: 가장 급한 빈 마감일에 한 차, 빈별 양", () => {
  const T0 = bulkTrucks([P("A", 4200, 300, 900), P("B", 8500, 400, 4000)])[0];
  return [T0.order, T0.arrive, T0.items.map(x => x.o.f + " " + x.q), T0.tot, T0.under];
}, ["2026-11-03", "2026-11-04", ["A 3500", "B 2000"], 5500, true]);
// 빈 A 하나: 지금 2,400 → 토(11/7) 주문 → 월(11/9, 7일 뒤) 아침 300 ≥ 150 OK, 월 주문 → 화 아침 0 → 마감 = 토, 주말 표시
t("벌크: 마감이 토요일이면 월 도착·주말 표시", () => {
  const T0 = bulkTrucks([P("A", 4200, 300, 2400)])[0];
  return [T0.order, T0.arrive, T0.weekend, T0.items[0].q];
}, ["2026-11-07", "2026-11-09", true, 3500]);

// ---------- 3. 포대 (4종 한 번에 · 가장 급한 포대 마감일 · 합계 50~70포 · 사료마다 28일분 이내 · 1포 20kg) ----------
// 하루 특호 20·1호 40·2호 60·3호 80kg, 지금 100·400·600·400kg
// 마감: 특호 100−20j ≥ 10 → j ≤ 4 · 3호 400−80j ≥ 40 → j ≤ 4 → 목(11/5) 주문 · 금(11/6, 4일 뒤) 도착
// 도착 때 남은 양 20·240·360·80 = 700kg. 최대 70포(1,400kg) → 모두 합쳐 2,100kg ÷ 하루 200kg = 10.5일
// → 같은 날 바닥나게 나누면 (10.5×쓰는 양 − 남은 양)÷20 = 9.5·9·13.5·38 → 정수로 대략 10·9·13·38 (합 70)
const G = (f, use, kg) => ({ f, bag: { kg: 20 }, kg, avg4: use, need: Array(56).fill(use) });
const BAGS = () => bagOrders([G("특호", 20, 100), G("1호", 40, 400), G("2호", 60, 600), G("3호", 80, 400)])[0];
t("포대: 주문일·도착일·합계 50~70", () => {
  const o = BAGS();
  return [o.order, o.arrive, o.tot >= 50 && o.tot <= 70];
}, ["2026-11-05", "2026-11-06", true]);
t("포대: 4종이 비슷한 날 바닥나게(가장 빨리·늦게 바닥나는 날 차이 2일 이하)", () => {
  const o = BAGS(), left = { 특호: 20, "1호": 240, "2호": 360, "3호": 80 }, use = { 특호: 20, "1호": 40, "2호": 60, "3호": 80 };
  const d = o.items.map(x => (x.q * 20 + left[x.o.f]) / use[x.o.f]);
  return Math.max(...d) - Math.min(...d) <= 2 ? "OK" : o.items.map((x, i) => x.o.f + " " + x.q + "포 " + d[i].toFixed(1) + "일").join(" · ");
}, "OK");
t("포대: 사료마다 28일분 이내", () => {
  const o = BAGS(), left = { 특호: 20, "1호": 240, "2호": 360, "3호": 80 }, use = { 특호: 20, "1호": 40, "2호": 60, "3호": 80 };
  return o.items.every(x => x.q * 20 + left[x.o.f] <= 28 * use[x.o.f]);
}, true);

// ---------- 4. 성적: 모돈 2두(경산), 2026-01-01 ~ 06-30 (181일) ----------
// T-1: 교배 1/6 → 분만 4/30(실12·사1·미0) → 이유 5/28(11두) · T-2: 교배 1/10 → 재발(분만 없음) · 이유 3/1(10두, 앞 분만 2/1 실 11)
// 기간 안 이유 = T-1 1/1(10) · T-2 3/1(10) · T-1 5/28(11) = 31두 → PSY = 31 ÷ 2두 × 365 ÷ 181 = 31.26 · 복당 실산 = (12+11)/2 = 11.5 · 총산 = (13+11)/2 = 12
// 분만율: 기간 −114일(2025-09-09 ~ 2026-03-08)의 1차 교배 = T-1 1/6, T-2 1/10, T-2 2025-10-10(→2/1 분만) = 3건 중 분만 2 → 66.7%
function setHerd() {
  state.sows = [{ id: "T-1", baseParity: 1, loc: "임신사 1동", breed: "LY" }, { id: "T-2", baseParity: 1, loc: "교배사", breed: "LY" }];
  state.records = [];
  state.startDate = "2025-01-01";
  const a = (ty, d, x) => addRecord(ty, d, x);
  a("분만", "2025-12-04", { sow: "T-1", live: 11, still: 0, mum: 0 });
  a("이유", "2026-01-01", { sow: "T-1", n: 10 });
  a("교배", "2026-01-06", { sow: "T-1", round: "1차" });
  a("분만", "2026-04-30", { sow: "T-1", live: 12, still: 1, mum: 0 });
  a("이유", "2026-05-28", { sow: "T-1", n: 11 });
  a("교배", "2025-10-10", { sow: "T-2", round: "1차" });
  a("분만", "2026-02-01", { sow: "T-2", live: 11, still: 0, mum: 0 });
  a("이유", "2026-03-01", { sow: "T-2", n: 10 });
  a("교배", "2026-03-06", { sow: "T-2", round: "1차" });
  a("임신확인", "2026-03-30", { sow: "T-2", result: "재발" });
  a("교배", "2026-04-01", { sow: "T-2", round: "1차" });
  a("분만", "2026-07-24", { sow: "T-2", live: 10, still: 0, mum: 0 });
  a("이유", "2026-08-21", { sow: "T-2", n: 9 });
  MEMO = {}; NPDX = null;
}
t("성적: PSY·복당 실산·총산·분만율", () => {
  setHerd();
  const m = metrics("2026-01-01", "2026-06-30"), r = x => Math.round(x * 100) / 100;
  return [r(m.psy), m.live, m.tot, r(m.frate)];
}, [31.26, 11.5, 12, 66.67]);
// 지난 기간 성적은 나중에 도태·입식이 있어도 바뀌면 안 됨: T-2 를 9/1 에 도태해도 1~6월에는 2두였으니 PSY 31.26 그대로
t("성적: 기간 뒤 도태해도 지난 PSY 그대로", () => {
  setHerd();
  addRecord("도태", "2026-09-01", { sow: "T-2", reason: "시험" }); MEMO = {};
  return Math.round(metrics("2026-01-01", "2026-06-30").psy * 100) / 100;
}, 31.26);

// ---------- 5. NPD (생산일 = 1차 교배→분만 + 분만→이유, 나머지 비생산) ----------
// T-1, 2026-01-01 ~ 05-31 (151일): 비생산 = 1/1~1/5(5일, 이유→재교배) + 5/28~5/31(4일) = 9일 → 9 ÷ 151 × 365 = 21.75
t("NPD: 모돈 1두 151일 중 9일", () => {
  setHerd();
  state.records = state.records.filter(r => r.data.sow === "T-1"); state.sows = state.sows.slice(0, 1); MEMO = {}; NPDX = null;
  const n = npdStat0("2026-01-01", "2026-05-31");
  return [n.days, n.sd, Math.round(n.npd * 100) / 100, n.R.wei];
}, [9, 151, 21.75, 9]);
// T-2, 2026-03-01 ~ 04-30 (61일): 이유 3/1 → 교배 3/6(재발) → 교배 4/1 → 분만 7/24
// 비생산 = 3/1~3/5(5일, 이유 후) + 3/6~3/31(26일, 재발·공태) = 31일
t("NPD: 재발 기간은 '재발·공태'로", () => {
  setHerd();
  const n = npdStat0("2026-03-01", "2026-04-30"), p = n.per.find(x => x.id === "T-2");
  return [p.n, p.wei, p.fail];
}, [31, 5, 26]);

// ---------- 6. 도태 후보 (최근 2산 총산 ≤ 9 · 난산 ≥ 30% · 무발정 21일 · 비생산 60일 · 재발·공태 2회 · 9산) ----------
t("도태: 최근 2산 총산 9·8 → 후보, 9·10 → 아님", () => {
  state.sows = [{ id: "C-1", baseParity: 1, loc: "임신사 1동" }, { id: "C-2", baseParity: 1, loc: "임신사 1동" }];
  state.records = [];
  [["C-1", "2026-01-10", 9], ["C-1", "2026-06-10", 8], ["C-2", "2026-01-10", 9], ["C-2", "2026-06-10", 10]].forEach(([s, d, n]) => {
    addRecord("분만", d, { sow: s, live: n, still: 0, mum: 0 });
    addRecord("이유", addDays(d, 28), { sow: s, n: n - 1 });
    addRecord("교배", addDays(d, 33), { sow: s, round: "1차" });
  });
  MEMO = {};
  return [/총산 8·9/.test(cullWhy(state.sows[0]) || ""), /총산/.test(cullWhy(state.sows[1]) || "")];
}, [true, false]);
t("도태: 이유 뒤 21일 넘게 교배 없음 → 무발정", () => {
  state.sows = [{ id: "C-3", baseParity: 2, loc: "교배사" }];
  state.records = [];
  addRecord("분만", "2026-09-10", { sow: "C-3", live: 12, still: 0, mum: 0 });
  addRecord("이유", "2026-10-08", { sow: "C-3", n: 11 });   // 11/2 까지 25일
  MEMO = {};
  return /무발정 25/.test(cullWhy(state.sows[0]) || "") ? "OK" : cullWhy(state.sows[0]);
}, "OK");

// ---------- 7. 더 (밤 점검 2026-11-30): MSY · 후보돈 첫 교배부터 · 기간 안 도태 · 1차 두 번 · 난산 비율 ----------
// A. MSY: 기간 1/1~6/30(181일) 출하 50두(+ 벌크 표시 10두는 뺌) · 모돈 2두 → 50 ÷ 2 × 365 ÷ 181 = 50.41
t("MSY: 출하 50두 ÷ 2두 × 365/181 (벌크 출하는 뺌)", () => {
  setHerd();
  addRecord("출하", "2026-03-10", { n: 30, kg: 115 });
  addRecord("출하", "2026-06-20", { n: 20, kg: 118 });
  addRecord("출하", "2026-05-01", { n: 10, kg: 116, bulk: true });
  MEMO = {};
  const m = metrics("2026-01-01", "2026-06-30");
  return [Math.round(m.msy * 100) / 100, m.ship];
}, [50.41, 50]);
// B. 후보돈이 기간 중간에 첫 교배(4/1): 모돈 일수 = 181×2 + 91(4/1~6/30) = 453 → 평균 2.5028두
//    PSY = 31 ÷ 2.5028 × 365 ÷ 181 = 31 × 365 ÷ 453 = 24.98
t("PSY: 후보돈은 첫 교배일부터 모돈 수에 들어감", () => {
  setHerd();
  state.sows.push({ id: "G-1", baseParity: 0, loc: "교배사", breed: "LY", gilt: true, intro: "2026-03-01" });
  addRecord("교배", "2026-04-01", { sow: "G-1", round: "1차" });
  MEMO = {}; NPDX = null;
  return [Math.round(avgSows("2026-01-01", "2026-06-30") * 10000) / 10000, Math.round(metrics("2026-01-01", "2026-06-30").psy * 100) / 100];
}, [2.5028, 24.98]);
// C. 기간 안에 도태(T-2, 4/30): T-2 모돈 일수 = 1/1~4/30 = 120일 → 평균 (181+120)/181 = 1.663
//    PSY = 31 × 365 ÷ 301 = 37.59
t("PSY: 기간 안에 도태한 모돈은 도태일까지만", () => {
  setHerd();
  addRecord("도태", "2026-04-30", { sow: "T-2", reason: "시험" });
  MEMO = {}; NPDX = null;
  return [Math.round(avgSows("2026-01-01", "2026-06-30") * 1000) / 1000, Math.round(metrics("2026-01-01", "2026-06-30").psy * 100) / 100];
}, [1.663, 37.59]);
// D. 분만율: 같은 발정에 1차를 두 번 누름(1/6·1/7, 둘 다 1차) → 분만 1 · 교배 2건으로 셈? 손계산(교배 단위) = 2건 모두 분만(105~125일 안) → T-1 몫 100%
t("분만율: 하루 차이로 1차가 두 번 들어가도 둘 다 분만으로 셈(떨어지지 않음)", () => {
  setHerd();
  addRecord("교배", "2026-01-07", { sow: "T-1", round: "1차" });
  MEMO = {};
  const m = metrics("2026-01-01", "2026-06-30");
  return Math.round(m.frate * 100) / 100;
}, 75); // 기간−114일 안 1차 4건(T-1 1/6·1/7, T-2 2025-10-10·3/6 재발) 중 분만 3 = 75%
// E. 난산 비율: 3산 중 1산 사산 4두(자동 난산) = 33% ≥ 30 → 후보 · 4산 중 1산 = 25% → 아님
t("도태: 난산 1/3산 → 후보, 1/4산 → 아님", () => {
  state.sows = [{ id: "D-1", baseParity: 0, loc: "임신사 1동" }, { id: "D-2", baseParity: 0, loc: "임신사 1동" }];
  state.records = [];
  const cyc = (s, d, still) => {
    addRecord("교배", addDays(d, -114), { sow: s, round: "1차" });
    addRecord("분만", d, { sow: s, live: 12, still, mum: 0 });
    addRecord("이유", addDays(d, 28), { sow: s, n: 11 });
  };
  ["2025-03-01", "2025-08-01", "2026-01-01"].forEach((d, i) => cyc("D-1", d, i === 1 ? 4 : 0));
  ["2024-10-01", "2025-03-01", "2025-08-01", "2026-01-01"].forEach((d, i) => cyc("D-2", d, i === 1 ? 4 : 0));
  addRecord("교배", "2026-02-03", { sow: "D-1", round: "1차" });
  addRecord("교배", "2026-02-03", { sow: "D-2", round: "1차" });
  MEMO = {};
  return [/난산 1\/3/.test(cullWhy(state.sows[0]) || ""), /난산/.test(cullWhy(state.sows[1]) || "")];
}, [true, false]);
// ---------- 8. 공휴일 배송 · 후보돈·도태 NPD (밤 점검 2026-12-07) ----------
// ---- 공휴일 (사료회사 휴무 = 주문·배송 없음) · 11/2 월 ~ 11/9 월
// A1 목 11/5 휴무: 수 11/4 오전 주문 → 목 배송 없음 → 금 11/6 도착
t("공휴일: 목 휴무면 수 주문 → 금 도착", () => { state.feedHoli = ["2026-11-05"]; const r = arriveOf("2026-11-04", false); state.feedHoli = []; return r; }, "2026-11-06");
// A2 화 11/3 휴무: 월 오후(마감 뒤) 주문 = 다음 주문 가능일 수 → 목 11/5 도착
t("공휴일: 화 휴무 + 월 오후 주문 → 수 주문 → 목 도착", () => { state.feedHoli = ["2026-11-03"]; const r = arriveOf("2026-11-02", true); state.feedHoli = []; return r; }, "2026-11-05");
// A3 월 11/9 휴무: 토 11/7 주문 → 일 없음 → 월 휴무 → 화 11/10
t("공휴일: 월 휴무 + 토 주문 → 화 도착", () => { state.feedHoli = ["2026-11-09"]; const r = arriveOf("2026-11-07", false); state.feedHoli = []; return r; }, "2026-11-10");
// A4 토 11/7 휴무: 금 11/6 오전 주문 → 토 휴무 → 일 → 월 11/9
t("공휴일: 토 휴무 + 금 오전 주문 → 월 도착", () => { state.feedHoli = ["2026-11-07"]; const r = arriveOf("2026-11-06", false); state.feedHoli = []; return r; }, "2026-11-09");
// A5 휴무일에는 주문 못 함, 휴무 전날 주문은 ‘주말·휴일 전’ (도착까지 이틀 넘음)
t("공휴일: 휴무일 주문 불가 · 전날 주문은 주말·휴일 전 표시", () => { state.feedHoli = ["2026-11-05"]; const r = [canOrder("2026-11-05"), arriveOf("2026-11-04", false), typeof feedWk === "function" ? feedWk("2026-11-04", arriveOf("2026-11-04", false), false) : [5, 6].includes(dow("2026-11-04")) || diff("2026-11-04", arriveOf("2026-11-04", false)) > 1]; state.feedHoli = []; return r; }, [false, "2026-11-06", true]);

// ---- NPD
// B1 후보돈 G-1: 도입 1/1(도입 기록), BCS 2/1, 첫 교배 3/1, 분만 6/23 (이유 없음). 기간 1/1~6/30
//    모돈 일수 = 첫 교배 3/1 ~ 6/30 = 122일 · 생산 = 3/1~6/23(교배→분만) + 6/23~ (포유) → 비생산 0 → NPD 0
t("NPD: 후보돈은 첫 교배부터, 도입·BCS 기간은 안 셈", () => {
  state.sows = [{ id: "G-1", baseParity: 0, loc: "교배사", gilt: true, intro: "2026-01-01" }];
  state.records = [];
  addRecord("도입", "2026-01-01", { sow: "G-1" });
  addRecord("BCS", "2026-02-01", { sow: "G-1", bcs: 3 });
  addRecord("교배", "2026-03-01", { sow: "G-1", round: "1차" });
  addRecord("임신확인", "2026-03-25", { sow: "G-1", result: "임신" });
  addRecord("분만", "2026-06-23", { sow: "G-1", live: 11, still: 0, mum: 0 });
  MEMO = {}; NPDX = null;
  const n = npdStat0("2026-01-01", "2026-06-30");
  return [n.sd, n.days, Math.round(avgSows("2026-01-01", "2026-06-30") * 1000) / 1000];
}, [122, 0, 0.674]);
// B2 교배 안 한 후보돈은 모돈 수·NPD 에 안 들어감
t("NPD: 아직 교배 안 한 후보돈은 0일", () => {
  state.sows = [{ id: "G-2", baseParity: 0, loc: "후보·격리칸", gilt: true, intro: "2026-01-01" }];
  state.records = [];
  addRecord("도입", "2026-01-01", { sow: "G-2" });
  MEMO = {}; NPDX = null;
  return npdStat0("2026-01-01", "2026-06-30"); // 모돈 일수가 없으면 null (화면은 ‘기록 없음’)
}, null);
// B3 경산돈 D-1: 이유 4/1 뒤 교배 없이 4/20 도태. 기간 4/1~6/30
//    모돈 일수 = 4/1~4/20 = 20일 · 비생산 = 4/1~4/20 = 20일(이유 후) → NPD = 20 ÷ 20 × 365 = 365
t("NPD: 이유 뒤 도태 — 도태일까지만, 그 기간 전부 비생산", () => {
  state.sows = [{ id: "D-1", baseParity: 3, loc: "교배사" }];
  state.records = [];
  addRecord("분만", "2026-03-04", { sow: "D-1", live: 11, still: 0, mum: 0 });
  addRecord("이유", "2026-04-01", { sow: "D-1", n: 10 });
  addRecord("도태", "2026-04-20", { sow: "D-1", reason: "시험" });
  MEMO = {}; NPDX = null;
  const n = npdStat0("2026-04-01", "2026-06-30");
  return [n.sd, n.days, Math.round(n.npd)];
}, [20, 20, 365]);
// ---------- 9. 사료 재고: 같은 날 잔량·입고 순서 (아침 점검 뒤 도착한 사료) ----------
// 오늘 09:00 잔량 800 → 11:00 입고 3,000 = 3,800 · 반대로 입고 뒤 잔량 3,800 을 쟀으면 잔량 3,800 (입고를 두 번 더하지 않음)
t("사료 재고: 같은 날 점검 뒤 입고도 더함", () => {
  const f = FARM.feed.bins[0].feed, R = (m, kg, at) => ({ id: "f" + at, type: "사료", workDate: TODAY, createdAt: TODAY + "T" + at + ":00.000Z", user: "a1", data: { kind: f, mode: m, kg } });
  state.records = [R("빈 잔량", 800, "00:00"), R("입고", 3000, "02:00")]; MEMO = {};
  const a = feedStock(f, 100).kg;
  state.records = [R("입고", 3000, "00:00"), R("빈 잔량", 3800, "02:00")]; MEMO = {};
  return [a, feedStock(f, 100).kg];
}, [3800, 3800]);
// ---------- 7. 자동 난산: 사산 4두 이상이면 난산 · 고쳐서 사산이 줄면 자동 난산은 거둠(직접 고른 난산은 그대로) ----------
t("자동 난산: 사산 4 → 난산, 고쳐서 1 → 거둠, 직접 고른 난산은 그대로", () => {
  const P = d => (FORMS["분만"].pre(d), [d.ease || null, !!d.dysAuto]);
  const a = { still: 4 }; P(a);
  return [[a.ease, !!a.dysAuto], P({ ...a, still: 1 }), P({ still: 1, ease: "난산" }), P({ ...a, still: 5 })];
}, [["난산", true], [null, false], ["난산", false], ["난산", true]]);
// ---------- 7. 임신돈 권장 급여량 (47g · 05 FARM.gfeed: 단계 kg + BCS + 1산 +0.2 + 18℃ 아래 1℃당 2.5% · 1.8~4.0) ----------
// 임신사 1동 15℃(+7.5%) · 2동 10℃(+20%)
// A 50일 BCS 2.5: (2.3+0.25)×1.075 = 2.74 → 2.7 · B 100일 BCS 4: (3.0−0.3)×1.075 = 2.90 → 2.9 · C 112일: 2.3×1.075 = 2.47 → 2.5
// F 2동 100일 BCS 1: (3.0+0.8)×1.2 = 4.56 → 최대 4.0 · E 1산 뒤 30일: (2.3+0.2)×1.075 = 2.69 → 2.7
t("임신돈 급여: 단계·BCS·1산·온도·최대", () => {
  state.sows = []; state.records = []; state.am = {}; state.gfOv = {};
  const mk = (id, bp, loc, ago, bcs) => {
    state.sows.push({ id, baseParity: bp, loc, breed: "LY" });
    if (ago != null) addRecord("교배", addDays(TODAY, -ago), { sow: id, round: "1차" });
    if (bcs != null) addRecord("BCS", addDays(TODAY, -1), { sow: id, score: bcs });
  };
  mk("A", 2, "임신사 1동", 50, 2.5); mk("B", 2, "임신사 1동", 100, 4); mk("C", 2, "임신사 1동", 112); mk("F", 2, "임신사 2동", 100, 1); mk("E", 0, "임신사 1동");
  addRecord("분만", addDays(TODAY, -200), { sow: "E", live: 12, still: 0, mum: 0 });
  addRecord("이유", addDays(TODAY, -172), { sow: "E", n: 11 });
  addRecord("교배", addDays(TODAY, -30), { sow: "E", round: "1차" });
  state.am[TODAY] = { "임신사 1동": { temp: "15" }, "임신사 2동": { temp: "10" } };
  MEMO = {}; NPDX = null;
  return state.sows.map(s => gestFeed(s).kg);
}, [2.7, 2.9, 2.5, 4, 2.7]);
// ---------- 8. 사료 빈 부피 (47c · 5t 규격 = 지름 1.8m · 깔때기 높이 1.8m · 반구 지붕) ----------
// 깔때기 = π×1.8/3×(0.81+0.135+0.0225) = 1.824㎥ · 가득 = 5t ÷ 0.65 = 7.692㎥(격자 근사 ±1%) · 왼쪽·오른쪽 바꿔도 같음 · 원통 안 기울기 = 평균 높이
t("사료 빈 부피: 깔때기·가득·대칭·기울기·kg 왕복", () => {
  const b = { ...FARM.feed.bins[0], name: "시험 빈", full: null }; state.binCfg = {}; // 규격 5t 그대로(실제 가득 full 없이)
  const g = binGeo(b), r = x => Math.round(x * 100) / 100;
  return [r(binVol(b, g.hc / g.H)), Math.abs(binVmax(b) - 7.692) / 7.692 < 0.01, r(binVol(b, 0.5, 0.7)) === r(binVol(b, 0.7, 0.5)), r(binVol(b, 0.5, 0.7)) === r(binVol(b, 0.6)), Math.round(binVol(b, binLevelOfKg(b, 2000)) * binDens(b) * 1000)];
}, [1.82, true, true, true, 2000]);

// ---------- 9. 이유하면 교배사로 옮기며 분만사 칸 번호는 비움(같은 번호 교배사 칸에 두 마리로 보이지 않게) · 되돌리기는 칸도 되돌림 ----------
t("이유: 교배사로 옮길 때 칸 비움 · 되돌리기는 칸까지", () => {
  window.confirm = () => true;
  state.sows = [{ id: "W-1", baseParity: 2, loc: "분만사", stall: "5", breed: "LY" }];
  state.records = [];
  addRecord("교배", addDays(TODAY, -142), { sow: "W-1", round: "1차" });
  addRecord("분만", addDays(TODAY, -28), { sow: "W-1", live: 12, still: 0, mum: 0 });
  MEMO = {}; NPDX = null;
  tab = "input"; openInput("이유"); ui.in.sel = ["W-1"]; doSave(true);
  const s = state.sows[0], a = [s.loc, s.stall || null];
  A.undo();
  return [a, [s.loc, s.stall || null]];
}, [["교배사", null], ["분만사", "5"]]);
// ---------- 10. 정액 주문 (40 semenOrder: 교배 하루 전부터 + 재교배 대기 + 레규 그룹, × 모돈당 2팩 − 재고) ----------
// A 이유 3일 전 → 내일 교배 ✓ · B 이유 8일 전 → 내일 9일째 ✗ · C 재발(재교배 대기) ✓ → 2두 × 2 = 4팩 − 재고 1 = 주문 3
t("정액 주문: 내일 교배·재교배 2두 × 2팩 − 재고 1 = 3", () => {
  state.sows = [{ id: "A", baseParity: 2, loc: "교배사" }, { id: "B", baseParity: 2, loc: "교배사" }, { id: "C", baseParity: 2, loc: "교배사" }];
  state.records = []; state.regu = null;
  const a = (ty, d, x) => addRecord(ty, addDays(TODAY, -d), x);
  a("분만", 31, { sow: "A", live: 12, still: 0, mum: 0 }); a("이유", 3, { sow: "A", n: 11 });
  a("분만", 36, { sow: "B", live: 12, still: 0, mum: 0 }); a("이유", 8, { sow: "B", n: 11 });
  a("분만", 80, { sow: "C", live: 12, still: 0, mum: 0 }); a("이유", 52, { sow: "C", n: 11 }); a("교배", 47, { sow: "C", round: "1차" }); a("임신확인", 25, { sow: "C", result: "재발" });
  const it = state.items.filter(x => x.cat === "정액" && !x.hidden);
  it.forEach((x, i) => state.records.push({ id: "st" + i, type: "재고", workDate: TODAY, createdAt: TODAY + "T00:00:00Z", user: "a1", data: { item: x.id, mode: "실사", qty: i ? 0 : 1 } }));
  state.cfg.semenPerSow = 2; MEMO = {};
  const o = semenOrder();
  return [o.n, o.doses, o.stock, o.order];
}, [2, 4, 1, 3]);
// 주문일 = 교배 하루 전, 토·일이면 앞 금요일 · 월요일 교배(11-09)·일요일 교배(11-08) → 금(11-06) · 이유 이튿날(교배 3일 넘게 남음)은 아직 0
t("정액 주문일: 하루 전 · 토·일은 금요일로 · 이르면 안 뜸", () => {
  state.sows = [{ id: "A", baseParity: 2, loc: "교배사" }]; state.records = []; state.regu = null;
  addRecord("분만", addDays(TODAY, -28), { sow: "A", live: 12, still: 0, mum: 0 }); addRecord("이유", TODAY, { sow: "A", n: 11 }); MEMO = {};
  return [semenBy("2026-11-05"), semenBy("2026-11-09"), semenBy("2026-11-08"), semenOrder().n];
}, ["2026-11-04", "2026-11-06", "2026-11-06", 0]);
// 빈 여유: 가득 6.5t − 잔량 = 3톤 이상일 때만 (3.5t 남음 ✓ · 3.6t 남음 ✗)
t("아침 브리핑: 빈 여유 3톤부터", () => {
  const f = kg => { state.sows = []; state.records = []; addRecord("사료", TODAY, { kind: "임신모돈", mode: "빈 잔량", kg }); MEMO = {}; return binRooms().map(x => x.name); };
  return [f(3500), f(3600)];
}, [["임신사 빈"], []]);
// ---------- 11. 도태 기준 나머지 (72 cullWhy: 비생산 60일 · 재발·공태 2회 · 9산) ----------
t("도태: 이유 65일 무교배 = 무발정·비생산 · 재발 2회 · 9산", () => {
  state.sows = [{ id: "X", baseParity: 2, loc: "교배사" }, { id: "Y", baseParity: 2, loc: "교배사" }, { id: "Z", baseParity: 8, loc: "임신사 1동" }];
  state.records = []; state.cullRule = null;
  const a = (ty, d, x) => addRecord(ty, addDays(TODAY, -d), x);
  a("분만", 93, { sow: "X", live: 12, still: 0, mum: 0 }); a("이유", 65, { sow: "X", n: 11 });
  a("분만", 130, { sow: "Y", live: 12, still: 0, mum: 0 }); a("이유", 102, { sow: "Y", n: 11 });
  a("교배", 97, { sow: "Y", round: "1차" }); a("임신확인", 75, { sow: "Y", result: "재발" }); a("교배", 70, { sow: "Y", round: "1차" }); a("임신확인", 48, { sow: "Y", result: "재발" }); a("교배", 40, { sow: "Y", round: "1차" });
  a("분만", 60, { sow: "Z", live: 12, still: 0, mum: 0 }); a("이유", 32, { sow: "Z", n: 11 }); a("교배", 27, { sow: "Z", round: "1차" });
  MEMO = {}; NPDX = null;
  return state.sows.map(s => cullWhy(s));
}, ["무발정 65일 · 비생산 65일", "재발·공태 2회", "9산"]);
// ---------- 12. 사료 예측 학습 보정 (47e fitFactor: 최근일수록 무겁게 0.88^n · 3번 이상 · 0.5~2) ----------
// 실제 100·120·150 ÷ 예측 100 → (77.44+105.6+150) ÷ (77.44+88+100) = 333.04 ÷ 265.44 = 1.2547
t("사료 학습: 가중 비율 1.2547 · 2번이면 없음 · 0.5~2 사이", () => {
  const O = (...a) => a.map(x => ({ act: x, pred: 100 }));
  return [Math.round(fitFactor(O(100, 120, 150)) * 10000) / 10000, fitFactor(O(100, 120)), fitFactor(O(300, 300, 300)), fitFactor(O(10, 10, 10))];
}, [1.2547, null, 2, 0.5]);

// ---------- 13. 배치도 분만사 칸 ‘새끼 n두’ = 지금 키우는 수(실산 ± 양자 − 포유 중 폐사) · 이유 기본값과 같음 ----------
// A 실산 12 → B 에게 2두 양자 → 1두 폐사 = 9 · B 실산 9 + 2 = 11
t("배치도: 분만사 칸 새끼 수는 양자·폐사 뒤 지금 수", () => {
  state.sows = [{ id: "A", baseParity: 2, loc: "분만사", stall: "3" }, { id: "B", baseParity: 2, loc: "분만사", stall: "4" }];
  state.records = [];
  const a = (ty, d, x) => addRecord(ty, addDays(TODAY, -d), x);
  a("교배", 125, { sow: "A", round: "1차" }); a("교배", 124, { sow: "B", round: "1차" });
  a("분만", 10, { sow: "A", live: 12, still: 0, mum: 0 }); a("분만", 10, { sow: "B", live: 9, still: 0, mum: 0 });
  a("양자", 9, { sow: "A", to: "B", n: 2 }); a("폐사", 5, { barn: "분만사", stage: "포유자돈", n: 1, sow: "A" });
  MEMO = {}; SIDX = null; ui.bmInfo = null;
  return state.sows.map(s => [weanGuess(s.id), stallVal(stallLook(s))]);
}, [[9, "새끼 9두"], [11, "새끼 11두"]]);

// ---------- 14. 벌크: 실제 가득 6.5t 빈(05 FARM full, 2026-12-19) — 14일분이 더 크면 빈 용량까지 ----------
// 하루 500 · 지금 1,000 → 화 아침 500 ≥ 250 OK, 수 아침 0 → 월(11/2) 주문·화 도착 · min(6500, 14×500=7000) − 500 = 6,000 → 6t(최소 6t 충족)
t("벌크: 6.5t 빈은 14일분이 넘으면 빈 용량까지(6,000kg)", () => {
  const T0 = bulkTrucks([P("A", 6500, 500, 1000)])[0];
  return [T0.order, T0.arrive, T0.items[0].q, T0.under];
}, ["2026-11-02", "2026-11-03", 6000, false]);
// 실제 설정 빈 용량: 임신·포유·젖먹이 6,500kg · 비육사 8,450kg
t("빈 용량: 임신·포유·젖먹이 6.5t · 비육사 규격 그대로", () => { state.binCfg = {}; return FARM.feed.bins.map(b => b.cap); }, [6500, 6500, 6500, 8450]);
// 설정에서 같은 규격(5톤)을 눌러 저장해 둔 휴대폰도 6.5t · 다른 규격(6톤)을 고르면 그 규격
t("빈 용량: 같은 규격 저장해도 실제 가득 6.5t · 다른 규격은 규격대로", () => {
  const b = FARM.feed.bins[0];
  state.binCfg = { [b.name]: { spec: 5 } }; const a = b.cap;
  state.binCfg = { [b.name]: { spec: 6 } }; const c = b.cap;
  state.binCfg = {};
  return [a, c];
}, [6500, 5050]);

// ---------- 15. 구간별 급여 판정 경계 (47f: −20% 이하 부족 · −10% 이하 부족 주의 · +15% 이상 과다 · 그 사이 적정) ----------
t("급여 판정: 80% 부족 · 90% 부족 주의 · 115% 과다 (경계 포함)", () => [0.79, 0.8, 0.85, 0.9, 0.95, 1.14, 1.15].map(r => devJudge(r)[1]), ["부족", "부족", "부족 주의", "부족 주의", "적정", "적정", "과다"]);

// ---------- 16. 번식 탭 수태율 (84 breedStats: 판정된 교배 중 임신 · 재발을 안 적고 다시 교배하면 앞 교배는 사고) ----------
// A: 교배 → (재발 기록 없이) 21일 뒤 재교배 → 임신 / B: 교배 → 재발 → 재교배 → 임신 = 교배 4번 중 임신 2 → 50%
t("수태율: 재발 기록 없이 재교배해도 앞 교배는 사고 (4번 중 2 = 50%)", () => {
  state.sows = [{ id: "A", baseParity: 2, loc: "교배사" }, { id: "B", baseParity: 2, loc: "교배사" }];
  state.records = [];
  const a = (ty, d, x) => addRecord(ty, addDays(TODAY, -d), x);
  a("교배", 80, { sow: "A", round: "1차" }); a("교배", 59, { sow: "A", round: "1차" }); a("임신확인", 35, { sow: "A", result: "임신" });
  a("교배", 70, { sow: "B", round: "1차" }); a("임신확인", 50, { sow: "B", result: "재발" }); a("교배", 48, { sow: "B", round: "1차" }); a("임신확인", 25, { sow: "B", result: "임신" });
  MEMO = {}; SIDX = null;
  const b = breedStats(90);
  return [b.n, b.rate];
}, [4, 50]);

// ---------- 17. 동기화 그룹 성적 (84 reguSummary: 투약 끝 뒤 1~10일 교배 · 그 뒤 첫 임신확인 · 교배 105~125일 분만 · 급여 빠진 날) ----------
// 후보 3두 · 18일 투약 중 2일 빠짐 · a·b 정시 교배(4회) · a 임신→분만 실산 12 · b 재발 · c 교배 없음
t("동기화 그룹 성적: 3두 중 교배 2 · 확인 2 · 임신 1 · 분만 1(실산 12) · 빠진 날 2", () => {
  state.records = [];
  state.sows = ["a", "b", "c"].map(id => ({ id, baseParity: 0, loc: "교배사", gilt: true }));
  const S = addDays(TODAY, -160), end = addDays(S, 17);
  const g = addRecord("동기화", S, { sows: ["a", "b", "c"], start: S, ml: 5, at: "08:00", days: 18 });
  for (let k = 0; k < 18; k++) if (k !== 3 && k !== 9) addRecord("레규급여", addDays(S, k), { batch: g.id, day: k + 1, ml: 5, time: "08:05" });
  const m = addDays(end, 4);
  for (const s of ["a", "b"]) for (let n = 1; n <= 4; n++) addRecord("교배", n <= 2 ? m : addDays(m, 1), { sow: s, round: n + "차", rg: g.id, session: n });
  addRecord("임신확인", addDays(m, 25), { sow: "a", result: "임신" });
  addRecord("임신확인", addDays(m, 21), { sow: "b", result: "재발" });
  addRecord("분만", addDays(m, 114), { sow: "a", live: 12, still: 1, mum: 0 });
  MEMO = {}; SIDX = null;
  const r = reguSummary(g);
  return [r.n, r.mated, r.checked, r.preg, r.farrow, r.live, r.miss];
}, [3, 2, 2, 1, 1, 12, 2]);

// ---------- 18. 산차 구성 (44p parityDist: 후보~2산 / 3~6산 / 7산~) ----------
t("산차 구성: 후보·2산 = 어린 축 2 · 3산 = 중심 1 · 7·9산 = 노산 2", () => {
  state.records = [];
  state.sows = [{ id: "g", baseParity: 0, gilt: true, loc: "후보·격리칸" }, ...[2, 3, 7, 9].map(n => ({ id: "p" + n, baseParity: n, loc: "교배사" }))];
  MEMO = {}; SIDX = null;
  const D = parityDist();
  return [D.tot, D.g.young, D.g.core, D.g.old, D.c["8+"].length];
}, [5, 2, 1, 2, 1]);

// ---------- 19. 모돈을 정해 ‘이유 입력’을 열면 이유두수 기본값 = 지금 키우는 수 (30 openInput · 고를 때와 같음) ----------
// 실산 12 → 2두 양자 보냄 → 1두 폐사 = 9
t("이유 입력 기본값: 모돈을 정해 열어도 양자·폐사 뒤 지금 수(9)", () => {
  state.sows = [{ id: "A", baseParity: 2, loc: "분만사" }, { id: "B", baseParity: 2, loc: "분만사" }];
  state.records = [];
  const a = (ty, d, x) => addRecord(ty, addDays(TODAY, -d), x);
  a("교배", 140, { sow: "A", round: "1차" }); a("분만", 25, { sow: "A", live: 12, still: 0, mum: 0 });
  a("교배", 140, { sow: "B", round: "1차" }); a("분만", 25, { sow: "B", live: 10, still: 0, mum: 0 });
  a("양자", 24, { sow: "A", to: "B", n: 2 }); a("폐사", 20, { barn: "분만사", stage: "포유자돈", n: 1, sow: "A" });
  MEMO = {}; SIDX = null;
  openInput("이유", { sow: "A" });
  const n = ui.in.fv.n;
  tab = "home"; ui.in = null;
  return n;
}, 9);

// ---------- 20. 돈군 두수 장부 (40 headLedger · bHeads: 시작 두수 − 폐사 ± 실사, 폐사는 그 돈사에서 가장 늦게 들어온 돈군에서) ----------
// A: 10/12 주 분만 실산 20(10+10) · B: 10/26 주 분만 실산 12 — 둘 다 분만사(3주령·1주령)
// 10/20 분만사 폐사 1 → 그날 분만사엔 A 만 → A 19 / 10/28 분만사 폐사 2 → 가장 늦게 들어온 B → B 10
// 10/29 모돈 폐사 1·교배사 폐사 1 → 돈군에서 안 뺌 / 10/30 분만사 실사 27 → 장부 29 와 차이 −2 를 B 부터 → B 8
t("돈군 두수 장부: A 20−1 = 19 · B 12−2−2(실사) = 8 · 모돈·교배사 폐사는 안 뺌", () => {
  state.sows = [{ id: "S1", baseParity: 2, loc: "분만사" }, { id: "S2", baseParity: 2, loc: "분만사" }, { id: "S3", baseParity: 2, loc: "분만사" }];
  state.records = []; state.mbatches = [];
  const a = (ty, d, x) => addRecord(ty, d, x);
  a("분만", "2026-10-12", { sow: "S1", live: 10, still: 0, mum: 0 }); a("분만", "2026-10-13", { sow: "S2", live: 10, still: 0, mum: 0 });
  a("분만", "2026-10-27", { sow: "S3", live: 12, still: 0, mum: 0 });
  a("폐사", "2026-10-20", { barn: "분만사", stage: "포유자돈", n: 1 });
  a("폐사", "2026-10-28", { barn: "분만사", stage: "포유자돈", n: 2 });
  a("폐사", "2026-10-29", { barn: "분만사", stage: "모돈", n: 1 }); a("폐사", "2026-10-29", { barn: "교배사", stage: "모돈", n: 1 });
  a("실사", "2026-10-30", { barn: "분만사", n: 27 });
  MEMO = {}; SIDX = null;
  const B = batches(), A = B.find(b => b.k === "2026-10-12"), Bb = B.find(b => b.k === "2026-10-26");
  return [bAge(A), bHeads(A, bAge(A)), bAge(Bb), bHeads(Bb, bAge(Bb))];
}, [3, 19, 1, 8]);

// ---------- 21. 요일표 날짜 (76: 이유 = 분만 주 4주 뒤 목 · 교배 · 입식 · 새끼 처치 · 격주 백신 돈군 열쇠·날짜) ----------
// 요일 기본값 FARM.week: 교배 월·화 · 처치 월·토 · 백신A 화 · 입식 화 · 이유 목 · 백신B 금 · 격주 기준 주 2027-01-04(log from 01-11)
// 이유: 1/7(목)·1/10(일)·1/4(월) 분만 → 그 주 월(1/4)+28일+목 = 2/4
// 교배(정시 수정 끔): 이유 2/4 + 3일 = 2/7(일) → 가까운 교배 요일 2/8(월) · 켬: 2/4 16:00 + 88h = 2/8 08:00 주사 → +30.5h = 2/9
// 입식: 분만 예정 2/11(목) → 전주 화 2/2 · 처치(3일령): 1/7 분만 → 1/9(토) · 1/4 분만 → 그 안에 처치 요일 없음 → 1/7
// 돈군 열쇠: 1/5 출생 → 1/4(묶기 전) · 1/12 → 1/18(앞 주를 뒤 주에) · 1/19 → 1/18 · 1/26 → 2/1
// 백신(열쇠 1/18): 7일령 → 1/26(화) 은 쉬는 주 → 2/2 · 21일령 → 2/16(1·2차 간격 14일) · 35일령(백신B 금) → 3/5
t("요일표 날짜: 이유 목 2/4 · 교배 2/8·정시 2/9 · 입식 2/2 · 처치 1/9·1/7 · 격주 돈군·백신 날짜", () => {
  const T0 = state.tai;
  state.tai = { on: false }; const m0 = mateOn("2027-02-04");
  state.tai = { on: true }; const m1 = mateOn("2027-02-04");
  state.tai = T0;
  return [
    ["2027-01-07", "2027-01-10", "2027-01-04"].map(weanOn), m0, m1, moveinOn("2027-02-11"),
    litOn("2027-01-07", { day: 3 }), litOn("2027-01-04", { day: 3 }),
    ["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"].map(batchKey),
    [7, 21, 35].map(day => bvaxOn("2027-01-18", { day }))
  ];
}, [["2027-02-04", "2027-02-04", "2027-02-04"], "2027-02-08", "2027-02-09", "2027-02-02", "2027-01-09", "2027-01-07",
  ["2027-01-04", "2027-01-18", "2027-01-18", "2027-02-01"], ["2027-02-02", "2027-02-16", "2027-03-05"]]);

(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ timezoneId: "Asia/Seoul", locale: "ko-KR" }), p = await ctx.newPage();
  let fail = 0;
  await p.addInitScript(g => {
    localStorage.clear(); localStorage.setItem("farm-gate", g);
    const D = Date, T0 = new D("2026-11-02T09:00:00+09:00").getTime();
    Date = class extends D { constructor(...a) { super(...(a.length ? a : [T0])) } static now() { return T0 } };
  }, GATE);
  await p.goto("file://" + PAGE); await p.waitForTimeout(1200);
  await p.addScriptTag({ content: Object.entries({ P, G, BAGS, setHerd }).map(([k, f]) => `window.${k} = ${f.toString()};`).join("\n") });
  const today = await p.evaluate(() => TODAY);
  if (today !== "2026-11-02") { console.log("오늘 날짜 고정 실패: " + today); process.exit(1); }
  for (const [name, fn, want] of T) {
    let got; try { got = await p.evaluate(fn) } catch (e) { got = "ERROR " + e.message.split("\n")[0] }
    const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++;
    console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : "\n  기대 " + JSON.stringify(want) + "\n  실제 " + JSON.stringify(got)));
  }
  await b.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
