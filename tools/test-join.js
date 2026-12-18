// 서버 없이 쓰던 휴대폰이 자동 연결(본서버 앱 SY_DEFAULT · 초대 링크 = 같은 길)될 때: node tools/test-join.js (밤 점검 2026-12-18)
// ① 이 휴대폰에 기록이 있으면 묻고 연결 ② 서버 것으로 바꾸기 전 이 휴대폰 기록·모돈을 따로 한 벌 보관 ③ 알림
const ROOT = require("path").join(__dirname, "..");
const { chromium } = require("playwright"), fs = require("fs"), http = require("http");
const { makeGas } = require(ROOT + "/tools/gas-mock.js");
const PAGE = ROOT + "/" + (process.env.PG || "test/index.html"), GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
let fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want), p = g === w; if (!p) fail++; console.log((p ? "PASS " : "FAIL ") + name + (p ? "" : "\n  기대 " + w + "\n  실제 " + g)); };
const PORT = 8799, URL = "http://localhost:" + PORT;
(async () => {
  const g = makeGas(), C = g.ctx, post = q => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(q) } }).s);
  const srv = http.createServer((q, s) => { let b = ""; q.on("data", c => (b += c)); q.on("end", () => { s.writeHead(200, { "Access-Control-Allow-Origin": "*" }); s.end(C.doPost({ postData: { contents: b } }).s); }); }).listen(PORT);
  const b = await chromium.launch(), p = await b.newPage(), dlg = [];
  p.on("pageerror", e => console.log("오류", e.message)); p.on("dialog", d => { dlg.push(d.message()); d.accept(); });
  await p.addInitScript(g => { if (!localStorage.getItem("__i")) { localStorage.clear(); localStorage.setItem("__i", "1"); localStorage.setItem("farm-gate", g); } }, GATE);
  await p.goto("file://" + PAGE); await p.waitForTimeout(1200);
  const h1 = await p.evaluate(() => pinHash("a1", "5678"));
  post({ a: "init", farm: "bidam", accounts: [{ id: "a1", name: "대표", role: "admin", ph: h1, pinLen: 4 }] });
  // 이 휴대폰에서 서버 없이 입력한 실제 기록 2건(모돈 추가·폐사)
  await p.evaluate(() => { state.sows.push({ id: "6-901", loc: "교배사", baseParity: 2 }); const r = addRecord("폐사", TODAY, { barn: "자돈사", n: 2 }); r.id = "LOCAL1"; save(); });
  const before = await p.evaluate(() => [state.records.length, state.sows.length, state.records.some(r => r.id === "LOCAL1"), state.sows.some(s => s.id === "6-901")]);
  // 자동 연결과 같은 길: farm-join → syInviteRun → syJoin(묻지 않음)
  await p.evaluate(U => { sessionStorage.setItem("farm-join", U); syInvDone = false; syInviteRun(); }, URL);
  await p.waitForTimeout(1500);
  await p.evaluate(async () => { const L = await syCall({ a: "login", acc: "a1", ph: pinHash("a1", "5678"), farm: syFarm() }); SY.token = L.token; SY.acc = "a1"; ME = "a1"; sySave(); await syPull(); });
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => [state.records.length, state.sows.length, state.records.some(r => r.id === "LOCAL1"), state.sows.some(s => s.id === "6-901"), Object.keys(localStorage).filter(k => /before|lost|bak/.test(k))]);
  const onServer = g.sheets.data.d.some(r => String(r[2]) === "LOCAL1");
  ok("① 기록이 있는 휴대폰은 연결 전에 물음", dlg, ["서버 기록으로 이 휴대폰 기록을 바꿀까요?"]);
  ok("② 서버 것으로 바뀜(이 휴대폰 기록은 서버에 안 올라감)", [after[2], after[3], onServer], [false, false, false]);
  const kept = await p.evaluate(() => { const b = JSON.parse(localStorage.getItem(KEY + "-beforejoin") || "null"); return b ? [b.records.length, b.sows.length, b.records.some(r => r.id === "LOCAL1"), b.sows.some(s => s.id === "6-901")] : null; });
  ok("② 바뀌기 전 기록·모돈을 따로 보관", kept, [before[0], before[1], true, true]);
  ok("③ 보관했다고 알림", /따로 보관했습니다/.test(await p.evaluate(() => (document.querySelector("#toastRoot") || {}).textContent || "")), true);
  await b.close(); srv.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
