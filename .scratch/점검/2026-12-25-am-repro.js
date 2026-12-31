// 밤 점검 2026-12-25 오전 재현: node .scratch/점검/2026-12-25-am-repro.js · F 레규 시각 변경 vs 급여 기록 · G 모돈 번호 변경 vs 다른 휴대폰 오프라인 기록
// 휴대폰 2대 동기화 시험: node tools/test-sync-race.js
// A 다른 할 일 동시 체크 · B 삭제 vs 오프라인 수정 · C 저장 직후(1.2초 안) 받기가 내 수정을 덮지 않음 · D 새 기록 저장 직후 받기 · E 모돈 동시 수정(지금은 통째로 나중 것, 참고 출력)
const ROOT = require("path").join(__dirname, "../..");
const { chromium } = require("playwright"), fs = require("fs"), http = require("http");
const { makeGas } = require(ROOT + "/tools/gas-mock.js");
const PAGE = ROOT + "/" + (process.env.PAGE || "test/index.html"), GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
const PORT = 8799;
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

  // A. 두 사람이 같은 날 다른 할 일을 체크 → 둘 다 남음
  // F. 레규 그룹 시각 바꾸기(휴대폰1) 와 같은 때 급여 기록(휴대폰2)
  await p1.evaluate(() => { const r = addRecord("동기화", TODAY, { sows: ["6-001", "6-002"], start: TODAY, ml: 5, at: "08:00", days: 18 }); r.id = "RG1"; save() });
  await both();
  await p1.evaluate(() => { const r = state.records.find(x => x.id === "RG1"); r.data.at = "14:30"; state.regu = { ...(state.regu || {}), at: "14:30" }; save() });
  await p2.evaluate(() => { const r = addRecord("레규급여", TODAY, { rg: "RG1", ml: 5, time: "08:05" }); r.id = "RF1"; save() });
  await both();
  const f = p => p.evaluate(() => [(state.records.find(x => x.id === "RG1") || {}).data.at, !!state.records.find(x => x.id === "RF1"), (state.regu || {}).at]);
  console.log("F 휴대폰1", JSON.stringify(await f(p1)), "휴대폰2", JSON.stringify(await f(p2)));

  await p1.evaluate(() => { state.sows.push({ id: "6-003", loc: "교배사", baseParity: 2, breed: "LY" }); addRecord("이유", addDays(TODAY, -5), { sow: "6-003", n: 10 }); save() }); await both();
  const SID = "6-003"; console.log("SID", SID, await p2.evaluate(() => state.sows.length));
  // G. 모돈 번호 바꾸기(휴대폰1, 6-003 → 6-303) 와 그 사이 휴대폰2 가 오프라인에서 6-003 교배 기록
  await p2.evaluate((SID) => { SY.url0 = SY.url; SY.url = "http://localhost:1"; sySave(); const r = addRecord("교배", TODAY, { sow: SID, round: "1차" }); r.id = "MG1"; save(); clearTimeout(syT); syDiff() }, SID);
  const ren = await p1.evaluate((SID) => { tab = "sow"; ui.sowId = SID; render(); A.peOpen(); const i = document.querySelector("#peId"); if (!i) return "no peId"; i.value = "6-303"; A.peSave(); return [state.sows.some(s => s.id === "6-303"), state.sows.some(s => s.id === SID)]; }, SID);
  console.log("G 이름 바꿈(휴대폰1)", JSON.stringify(ren));
  await sync(p1);
  await p2.evaluate(async () => { await syQ(() => {}); SY.url = SY.url0; sySave() });
  await both();
  const gq = p => p.evaluate((SID) => { const r = state.records.find(x => x.id === "MG1"); return [r ? r.data.sow : null, state.sows.some(s => s.id === SID), state.sows.some(s => s.id === "6-303"), state.records.filter(x => x.data && x.data.sow === SID).length]; }, SID);
  console.log("G 휴대폰1 [MG1 모돈, 6-003 있음, 6-303 있음]", JSON.stringify(await gq(p1)), "휴대폰2", JSON.stringify(await gq(p2)));
  await b.close(); srv.close();
})();
