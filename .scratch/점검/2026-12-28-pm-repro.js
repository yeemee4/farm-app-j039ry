// 밤 점검 2026-12-28 오후 재현: node .scratch/점검/2026-12-28-pm-repro.js · 두 휴대폰이 같은 할 일을 같은 때 체크 → 풀기
// 휴대폰 2대 동기화 시험: node tools/test-sync-race.js
// A 다른 할 일 동시 체크 · B 삭제 vs 오프라인 수정 · C 저장 직후(1.2초 안) 받기가 내 수정을 덮지 않음 · D 새 기록 저장 직후 받기 · E 모돈 동시 수정(지금은 통째로 나중 것, 참고 출력)
const ROOT = require("path").join(__dirname, "../..");
const { chromium } = require("playwright"), fs = require("fs"), http = require("http");
const { makeGas } = require(ROOT + "/tools/gas-mock.js");
const PAGE = ROOT + "/" + (process.env.PAGE || "test/index.html"), GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
const PORT = 8811;
let fail = 0; const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want), p = g === w; if (!p) fail++; console.log((p ? "PASS " : "FAIL ") + name + (p ? "" : "\n  기대 " + w + "\n  실제 " + g)) };
(async () => {
  const g = makeGas(), C = g.ctx, post = q => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(q) } }).s);
  const srv = http.createServer((q, s) => { let b = ""; q.on("data", c => b += c); q.on("end", () => { s.writeHead(200, { "Access-Control-Allow-Origin": "*" }); s.end(C.doPost({ postData: { contents: b } }).s) }) }).listen(PORT);
  const b = await chromium.launch();
  const phone = async () => { const p = await b.newPage(); p.on("pageerror", e => console.log("페이지 오류", e.message));
    await p.addInitScript(g => { if (!localStorage.getItem("__i")) { localStorage.clear(); localStorage.setItem("__i", "1"); localStorage.setItem("farm-gate", g) } window.confirm = () => true }, GATE);
    await p.goto("file://" + PAGE); await p.waitForTimeout(1200); return p };
  const join = (p, acc, pin) => p.evaluate(async ([acc, pin, port]) => { SY.url = "http://localhost:" + port; sySave(); await A.syJoin(null, true);
    const L = await syCall({ a: "login", acc, ph: pinHash(acc, pin), farm: syFarm() }); SY.token = L.token; SY.acc = acc; ME = acc; sySave(); await syPull() }, [acc, pin, PORT]);
  const p1 = await phone(); const [h1, h2] = await p1.evaluate(() => [pinHash("a1", "5678"), pinHash("w1", "8642")]);
  post({ a: "init", farm: "bidam", accounts: [{ id: "a1", name: "대표", role: "admin", ph: h1, pinLen: 4 }, { id: "w1", name: "팀장", role: "lead", farm: "bidam", ph: h2, pinLen: 4 }] });
  await join(p1, "a1", "5678"); await p1.evaluate(async () => { syDiff(); await syQ(() => {}) });
  const p2 = await phone(); await join(p2, "w1", "8642");
  const sync = async p => p.evaluate(async () => { clearTimeout(syT); syDiff(); await syQ(() => {}); await syPull() });
  const both = async () => { await sync(p1); await sync(p2); await sync(p1) };

  // H. 두 휴대폰이 같은 할 일을 같은 때 체크(둘 다 온라인, 보내기 전에 각자 체크)
  const pickTodo = p => p.evaluate(() => { tab = "todo"; render(); for (const x of buildTodos()) { openTodo(x.k); const c = document.querySelector("input[data-tdk]"); if (c) return c.dataset.tdk; } return null; });
  const K = await pickTodo(p1); const K2 = await pickTodo(p2);
  console.log("할 일 키", K, K === K2);
  const check = (p, K) => p.evaluate(K => { tab = "todo"; render(); for (const x of buildTodos()) { openTodo(x.k); const c = [...document.querySelectorAll("input[data-tdk]")].find(e => e.dataset.tdk === K); if (c) { c.checked = true; toggleTodo(c); return true; } } return false; }, K);
  console.log("체크", await check(p1, K), await check(p2, K));
  await both(); await both();
  const st = p => p.evaluate(K => [state.records.filter(r => r.type === "조치").length, (state.todoLog || {})[K] ? state.todoLog[K].rec : null], K);
  console.log("H 휴대폰1 [조치 기록 수, 체크의 기록 id]", JSON.stringify(await st(p1)), "휴대폰2", JSON.stringify(await st(p2)));
  // 휴대폰1 에서 체크 풀기
  await p1.evaluate(K => { tab = "todo"; render(); for (const x of buildTodos()) { openTodo(x.k); const c = [...document.querySelectorAll("input[data-tdk]")].find(e => e.dataset.tdk === K); if (c) { c.checked = false; toggleTodo(c); return; } } }, K);
  await both(); await both();
  console.log("H 풀기 뒤 휴대폰1", JSON.stringify(await st(p1)), "휴대폰2", JSON.stringify(await st(p2)));
  await b.close(); srv.close();
})();
