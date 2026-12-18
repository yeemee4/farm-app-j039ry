// 재현: 배열 설정(tasks·items·mbatches)을 휴대폰 2대가 동시에 추가하면 한쪽이 사라짐 · node .scratch/점검/2026-12-14-pm-repro.js (밤 점검 2026-12-14 오후)
// 결과 줄 [휴대폰1 것 남음, 휴대폰2 것 남음] — 지금은 [false,true]: 휴대폰1 이 추가한 것이 두 휴대폰 모두에서 사라짐
const ROOT = require("path").join(__dirname, "../..");
const { chromium } = require("playwright"), fs = require("fs"), http = require("http");
const { makeGas } = require(ROOT + "/tools/gas-mock.js");
const PAGE = ROOT + "/" + (process.env.PAGE || "test/index.html"), GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
const PORT = 8797;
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

  const show = async (k) => [await p1.evaluate(k => (state[k] || []).map(x => x.id || x.k || x.name || JSON.stringify(x).slice(0, 20)), k), await p2.evaluate(k => (state[k] || []).map(x => x.id || x.k || x.name || JSON.stringify(x).slice(0, 20)), k)];
  console.log("tasks 예:", await p1.evaluate(() => JSON.stringify(state.tasks[0]).slice(0, 200)));
  // 동시에 하나씩 추가
  await p1.evaluate(() => { state.tasks.push({ ...state.tasks[0], id: "T-p1", t: "휴대폰1 할 일" }); state.items.push({ ...state.items[0], id: "I-p1", name: "휴대폰1 품목" }); state.mbatches.push({ ...state.mbatches[0], k: "2026-01-05", id: "M-p1" }); save() });
  await p2.evaluate(() => { state.tasks.push({ ...state.tasks[0], id: "T-p2", t: "휴대폰2 할 일" }); state.items.push({ ...state.items[0], id: "I-p2", name: "휴대폰2 품목" }); state.mbatches.push({ ...state.mbatches[0], k: "2026-01-12", id: "M-p2" }); save() });
  await both();
  for (const k of ["tasks", "items", "mbatches"]) { const [a, c] = await show(k); const has = arr => ["p1", "p2"].map(x => arr.some(v => String(v).includes(x) || String(v).includes(x === "p1" ? "2026-01-05" : "2026-01-12"))); console.log(k, "휴대폰1", JSON.stringify(has(a)), "휴대폰2", JSON.stringify(has(c))); }
  await b.close(); srv.close(); process.exit(0);
})();
