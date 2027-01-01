/* ================= 기본 설정 ================= */
const CFG = {
  gest: FARM.gest,
  weanMateLimit: 4,
  returnCheck: FARM.checkDays,
  pregCheck: FARM.pregDays[0],
  farrowIn: FARM.farrowIn,
  weanDay: FARM.weanDay,
  st: { weanNoMate: 14, farrowNoWean: 42, mateNoCheck: 35, gestOver: 117, giltNoMate: 60 }
};
const ST_LABEL = {
  weanNoMate: "이유 후 교배 기록 없음",
  farrowNoWean: "분만 후 이유 기록 없음",
  mateNoCheck: "교배 후 임신 확인 없음",
  gestOver: "교배 후 분만 기록 없음",
  giltNoMate: "후보돈 도입 후 교배 없음"
};
const BARNS = FARM.barns.slice();
const SOW_LOCS = FARM.sowLocs.slice();
const PIG_STAGES = ["포유자돈", "이유자돈", "육성돈", "비육돈", "모돈", "웅돈"];
const CAUSES = ["압사", "설사·소화기", "호흡기", "허약", "외상", "원인불명", "기타"];
const WORKERS = ["김OO", "이OO", "박OO", "Nguyen"];
const ACTIONS = [
  "보온 확인",
  "환기 점검",
  "전해질 급여",
  "초유·젖 확인",
  "격리",
  "소독",
  "분만틀·보온등 점검",
  "수의사 연락",
  "부검·시료 채취",
  "투약",
  "재확인"
];
const REC = {
  "설사·소화기": ["보온 확인", "전해질 급여", "격리", "재확인"],
  호흡기: ["환기 점검", "격리", "수의사 연락", "재확인"],
  압사: ["분만틀·보온등 점검", "재확인"],
  허약: ["보온 확인", "초유·젖 확인", "재확인"],
  외상: ["격리", "소독", "재확인"],
  원인불명: ["수의사 연락", "부검·시료 채취", "재확인"],
  기타: ["재확인"]
};
const CULL_REASONS = ["번식장애(재발·공태)", "산자수 저조", "지제·다리 불량", "노산", "질병", "기타"];
const TYPES = {
  폐사: { c: "var(--red)", s: "폐" },
  교배: { c: "var(--blue)", s: "교" },
  임신확인: { c: "var(--accent)", s: "진" },
  분만: { c: "var(--accent)", s: "분" },
  이유: { c: "var(--amber)", s: "이" },
  백신: { c: "var(--blue)", s: "백" },
  이동: { c: "var(--muted)", s: "동" },
  출하: { c: "var(--accent)", s: "출" },
  사료: { c: "var(--amber)", s: "사" },
  약품: { c: "var(--blue)", s: "약" },
  특이사항: { c: "var(--muted)", s: "특" },
  도입: { c: "var(--muted)", s: "후" },
  조치: { c: "var(--accent)", s: "✓" },
  도태: { c: "var(--ink)", s: "도" },
  BCS: { c: "var(--muted)", s: "B" },
  돈군백신: { c: "var(--blue)", s: "군" },
  재고: { c: "var(--amber)", s: "재" },
  양자: { c: "var(--accent)", s: "양" },
  실사: { c: "var(--muted)", s: "실" },
  출입: { c: "var(--muted)", s: "입" },
  소독: { c: "var(--blue)", s: "소" },
  분뇨: { c: "var(--amber)", s: "뇨" },
  급여: { c: "var(--accent)", s: "급" }
};
const LABEL = {
  임신확인: "임신 확인",
  백신: "모돈 백신",
  약품: "돈군 약품",
  도입: "후보돈 도입",
  돈군백신: "방별 백신",
  재고: "재고 입출고",
  출입: "출입 기록",
  소독: "소독 실시",
  분뇨: "분뇨 처리",
  급여: "급여 기록"
};
const L = x => (state && state.labels && state.labels.quick && state.labels.quick[x]) || t(LABEL[x] || x);
const QUICK = [
  "폐사",
  "교배",
  "임신확인",
  "분만",
  "이유",
  "백신",
  "돈군백신",
  "이동",
  "출하",
  "사료",
  "약품",
  "재고",
  "특이사항",
  "도입",
  "BCS",
  "출입",
  "소독",
  "분뇨"
]; // 급여 입력은 코드만 남기고 화면에서 뺌 · 출입·소독·분뇨는 뺐다가 맨 아래로 다시 넣음(대표 2027-01-01)
const DAILY = ["폐사", "교배", "분만", "이유", "이동", "사료"];

/* ================= 날짜 ================= */
const pad = n => String(n).padStart(2, "0");
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const TODAY = fmt(new Date());
let REF = TODAY;
// 날짜 글자 → 숫자: 같은 날짜를 수만 번 계산해서(성적·사료효율) 한 번 계산한 값을 기억(밤 점검 2026-11-27, 결과 같음)
const UTC_C = new Map();
const toUTC = s => {
  let v = UTC_C.get(s);
  if (v === undefined) {
    const [y, m, d] = s.split("-").map(Number);
    v = Date.UTC(y, m - 1, d);
    if (UTC_C.size > 50000) UTC_C.clear();
    UTC_C.set(s, v);
  }
  return v;
};
const addDays = (s, n) => {
  const t = new Date(toUTC(s) + n * 864e5);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};
const diff = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
const WD = "일월화수목금토";
// 요일 글자: 작업자 언어로(밤 점검 2026-11-28 · 베트남어 화면에 ‘(토)’가 그대로 보이던 것)
const WD_L = {
  vi: ["CN", "T2", "T3", "T4", "T5", "T6", "T7"],
  ne: ["आइत", "सोम", "मंगल", "बुध", "बिहि", "शुक्र", "शनि"],
  km: ["អា", "ច", "អ", "ព", "ព្រ", "សុ", "ស"],
  th: ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"]
};
const wdOf = i => {
  try {
    if (WD_L[LANG]) return WD_L[LANG][i]; // LANG 은 50-i18n 에서 정함(그 전에 부르면 한국어)
  } catch (e) {}
  return WD[i];
};
const kDate = s => {
  const t = new Date(toUTC(s));
  return `${t.getUTCMonth() + 1}/${t.getUTCDate()} (${wdOf(t.getUTCDay())})`;
};
const kTime = iso => {
  const t = new Date(iso);
  return `${pad(t.getHours())}:${pad(t.getMinutes())}`;
};
const localDateOf = iso => fmt(new Date(iso));

/* ================= 저장 ================= */
const KEY = ENV === "test" ? "farm-test-v3" : ENV === "demo" ? "farm-demo-v3" : "farm-proto-v3"; // 시험용(test/)·시연용(demo/)은 저장 공간 따로
let state,
  storageOK = true;
function load() {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return JSON.parse(s);
  } catch (e) {
    storageOK = false;
  }
  return null;
}
// 같은 화면·같은 데이터 안에서 무거운 계산 한 번만(저사양 기기) — 저장·화면 그리기·기록 수 변화 때 비움
let MEMO = {};
function memo(k, f) {
  k += "|" + state.records.length + "|" + state.sows.length + (EXCL ? "|x" + EXCL : ""); // EXCL = 고치는 중인 기록을 뺀 계산(20)
  return k in MEMO ? MEMO[k] : (MEMO[k] = f());
}
// 기록 종류별 묶음(순서 그대로) — state.records 전체를 매번 훑지 않게
const recsOf = ty =>
  memo("ty", () => {
    const m = {};
    state.records.forEach(r => (m[r.type] = m[r.type] || []).push(r));
    return m;
  })[ty] || [];
// 모돈별 기록(data.sow, 순서 그대로) — 모돈마다 기록 전체를 거르지 않게(npdSegs·sowCycles · 밤 점검 2026-12-25)
const recsOfSow = id =>
  memo("bySow", () => {
    const m = {};
    state.records.forEach(r => r.data && r.data.sow && (m[r.data.sow] = m[r.data.sow] || []).push(r));
    return m;
  })[id] || [];
const AFTER_SAVE = []; // 저장 뒤 할 일(90 동기화 등) — save 를 감싸지 말고 여기에 등록
let SAVE_N = 0; // 저장 횟수(아래 탭 숫자 기억 navBadge 가 씀)
function save() {
  SAVE_N++;
  SIDX = null;
  MEMO = {};
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(state, (k, v) => (k === "records" && Array.isArray(v) ? v.filter(r => !r._old) : v))
    );
    storageOK = true; // 공간을 비워 다시 저장되면 경고를 거둠
  } catch (e) {
    storageOK = false;
  }
  AFTER_SAVE.forEach(f => f());
}
let uid = Date.now();
const DEVID = (() => {
  try {
    let d = localStorage.getItem("farm-dev");
    if (!d) {
      d = Math.random().toString(36).slice(2, 5);
      localStorage.setItem("farm-dev", d);
    }
    return d;
  } catch (e) {
    return Math.random().toString(36).slice(2, 5);
  }
})();
const newId = () => (uid++).toString(36) + DEVID; // 기기 표시를 붙여 여러 휴대폰에서 겹치지 않게
const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
