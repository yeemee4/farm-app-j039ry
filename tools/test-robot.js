// 알림 로봇·새 휴대폰이 예시 데이터를 서버에 올리지 않는지: node tools/test-robot.js (2027-01-01 · 가짜 아침 점검이 실제 서버에 쌓였던 문제)
// ① 로봇(tools/robot.js 그대로)은 alarm§ 만 올림 ② 새 휴대폰이 연결해도 예시 아침 점검·할 일 체크·폐사 판단을 안 올림 ③ 서버에 있던 값은 휴대폰으로 받음
const ROOT = require("path").join(__dirname, "..");
const { chromium } = require("playwright"), fs = require("fs"), http = require("http"), { spawn } = require("child_process");
const { makeGas } = require("./gas-mock.js");
const PG = process.env.PG || "test/index.html", PAGE = ROOT + "/" + PG, GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
let fail = 0; const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want), p = g === w; if (!p) fail++; console.log((p ? "PASS " : "FAIL ") + name + (p ? "" : "\n  기대 " + w + "\n  실제 " + g)) };
const PORT = 8801, URL = "http://localhost:" + PORT;
(async () => {
  const g = makeGas(), C = g.ctx, post = q => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(q) } }).s);
  const srv = http.createServer((q, s) => { let b = ""; q.on("data", c => (b += c)); q.on("end", () => { s.writeHead(200, { "Access-Control-Allow-Origin": "*" }); s.end(C.doPost({ postData: { contents: b } }).s) }) }).listen(PORT);
  const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", e => { fail++; console.log("페이지 오류", e.message) });
  await p.addInitScript(g => { localStorage.clear(); localStorage.setItem("farm-gate", g); window.confirm = () => true }, GATE);
  await p.goto("file://" + PAGE); await p.waitForTimeout(1200);
  const [ha, hr] = await p.evaluate(() => [pinHash("a1", "5678"), pinHash("rb", "8642")]);
  post({ a: "init", farm: "bidam", accounts: [{ id: "a1", name: "대표", role: "admin", ph: ha, pinLen: 4 }, { id: "rb", name: "알림 로봇", role: "admin", farm: "bidam", ph: hr, pinLen: 4 }] });
  const tk = post({ a: "login", acc: "a1", ph: ha, farm: "bidam" }).token, K = (k, id, o) => ({ farm: "bidam", k, id, j: JSON.stringify(o) });
  post({ a: "push", token: tk, rows: [K("sow", "6-010", { id: "6-010", loc: "교배사", baseParity: 3 }), K("key", "am§2026-12-31", { 교배사: { time: "09:00", temp: "5", bad: [], memo: "" } }), K("key", "todoLog§real", { user: "대표" })] });
  const ids = () => g.sheets.data.d.filter(r => r[1] === "key" && String(r[3]) !== "{}").map(r => String(r[2])).filter(i => /^(am|todoLog|dayDec|zero|tasks|memo|assign|alarm)/.test(i)).sort();
  const out = await new Promise(res => { let o = ""; const c = spawn("node", [ROOT + "/tools/robot.js"], { env: { ...process.env, ROBOT_URL: URL, ROBOT_PIN: "8642", PAGE: PG } }); c.stdout.on("data", d => (o += d)); c.stderr.on("data", d => (o += d)); c.on("close", () => res(o)) });
  console.log("로봇:", out.trim());
  ok("① 로봇은 알림 계획만 올림", ids(), ["alarm§plan", "alarm§robot", "am§2026-12-31", "todoLog§real"]);
  await p.evaluate(async U => { SY.url = U; sySave(); await A.syJoin(null, true); const L = await syCall({ a: "login", acc: "a1", ph: pinHash("a1", "5678"), farm: syFarm() }); SY.token = L.token; SY.acc = ME = "a1"; sySave(); await syPull(); syDiff(); await syFlush() }, URL);
  await p.waitForTimeout(2500);
  ok("② 새 휴대폰: 예시 아침 점검·할 일 체크를 안 올림", ids().filter(i => !/^(tasks|zero|memo|assign)$/.test(i)), ["alarm§plan", "alarm§robot", "am§2026-12-31", "todoLog§real"]);
  ok("③ 서버 값은 받음", await p.evaluate(() => [state.sows.map(s => s.id), (state.am["2026-12-31"].교배사 || {}).temp, Object.keys(state.todoLog)]), [["6-010"], "5", ["real"]]);
  await b.close(); srv.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
