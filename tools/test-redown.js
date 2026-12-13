// 저장 직후 앱이 닫힌 기록 시험: node tools/test-redown.js  (밤 점검 2026-12-04)
// 저장하고 1.2초 안에 앱을 새로 열면(끄기·자정 새로 열기) 그 기록이 보낼 목록에 아직 없음
// ① 새로 연 뒤 보낼 목록에 올라감 ② 연결되면 서버로 감 ③ ‘이 휴대폰만 다시 받기’ 해도 지워지지 않음
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http");
const { makeGas } = require("./gas-mock.js");
const PAGE = path.join(__dirname, "../test/index.html"), GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
let fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want), p = g === w; if (!p) fail++; console.log((p ? "PASS " : "FAIL ") + name + (p ? "" : "\n  기대 " + w + "\n  실제 " + g)) };
const PORT = 8798, URL = "http://localhost:" + PORT;
(async () => {
  const g = makeGas(), C = g.ctx, post = q => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(q) } }).s);
  const srv = http.createServer((q, s) => { let b = ""; q.on("data", c => (b += c)); q.on("end", () => { s.writeHead(200, { "Access-Control-Allow-Origin": "*" }); s.end(C.doPost({ postData: { contents: b } }).s) }) }).listen(PORT);
  const b = await chromium.launch();
  const p = await b.newPage(); p.on("pageerror", e => console.log("페이지 오류", e.message));
  await p.addInitScript(g => { if (!localStorage.getItem("__init")) { localStorage.clear(); localStorage.setItem("farm-gate", g); localStorage.setItem("__init", "1") } /* 새로 열어도 안 지움(sessionStorage 는 가끔 새로 열 때 사라져 시험이 흔들렸음) */ window.confirm = () => true }, GATE);
  await p.goto("file://" + PAGE); await p.waitForTimeout(1200);
  const h1 = await p.evaluate(() => pinHash("a1", "5678"));
  post({ a: "init", farm: "bidam", accounts: [{ id: "a1", name: "대표", role: "admin", ph: h1, pinLen: 4 }] });
  await p.evaluate(async ([U]) => { SY.url = U; sySave(); await A.syJoin(null, true);
    const L = await syCall({ a: "login", acc: "a1", ph: pinHash("a1", "5678"), farm: syFarm() }); SY.token = L.token; SY.acc = "a1"; ME = "a1"; localStorage.setItem(SKEY, "a1"); sySave(); await syPull() }, [URL]);
  await p.waitForTimeout(2500); // 연결 뒤 1.5초에 한 번 더 받기(syJoin) — 끝난 뒤 시작
  ok("준비: 가짜 서버에 연결됨(아니면 아래 결과는 시험 도구 문제)", await p.evaluate(() => syOn()), true);
  const onServer = id => g.sheets.data.d.some(r => r[0] === "bidam" && r[1] === "rec" && String(r[2]) === id && Number(r[5]) !== 1);
  // 오프라인에서 저장하고 바로 새로 열기
  await p.evaluate(() => { SY.url = "http://localhost:1"; sySave(); const r = addRecord("폐사", TODAY, { barn: "자돈사", n: 4, cause: "허약" }); r.id = "rd1"; save(); });
  await p.reload(); await p.waitForTimeout(3500);
  if (process.env.DBG) console.log("DBG", await p.evaluate(() => JSON.stringify({ has: state.records.some(r => r.id === "rd1"), on: syOn(), join: SY.join, rep: SY.replace, url: SY.url, snap: !!(SY.snap && SY.snap.rec.rd1), n: state.records.length })));
  ok("① 새로 연 뒤 보낼 목록에 있음(못 보낸 1건 이상)", [await p.evaluate(() => !!SY.out["rec|rd1"]), await p.evaluate(() => syPending() >= 1)], [true, true]);
  await p.evaluate(async U => { SY.url = U; sySave(); await A.syReDown(); }, URL);
  await p.waitForTimeout(800);
  ok("②③ 연결 뒤 ‘이 휴대폰만 다시 받기’ → 서버에 있음 · 휴대폰에 그대로", [onServer("rd1"), await p.evaluate(() => state.records.some(r => r.id === "rd1"))], [true, true]);
  await b.close(); srv.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
