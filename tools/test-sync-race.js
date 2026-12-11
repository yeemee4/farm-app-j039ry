// 휴대폰 2대 동기화 시험: node tools/test-sync-race.js
// A 다른 할 일 동시 체크 · B 삭제 vs 오프라인 수정 · C 저장 직후(1.2초 안) 받기가 내 수정을 덮지 않음 · D 새 기록 저장 직후 받기 · E 모돈 동시 수정(지금은 통째로 나중 것, 참고 출력)
const ROOT = require("path").join(__dirname, "..");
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

  // A. 두 사람이 같은 날 다른 할 일을 체크 → 둘 다 남음
  await p1.evaluate(() => { state.tdone = state.tdone || {}; state.tdone["t-A"] = { at: "x1", user: "a1" }; save() });
  await p2.evaluate(() => { state.tdone = state.tdone || {}; state.tdone["t-B"] = { at: "x2", user: "w1" }; save() });
  await both();
  const td = p => p.evaluate(() => Object.keys(state.tdone || {}).filter(k => k.startsWith("t-")).sort());
  ok("A. 다른 항목 동시 체크 → 두 휴대폰 모두 둘 다", [await td(p1), await td(p2)], [["t-A", "t-B"], ["t-A", "t-B"]]);

  // B. 휴대폰1 이 기록 X 삭제, 휴대폰2 는 오프라인에서 X 수정 → 다시 연결
  await p1.evaluate(async () => { const r = addRecord("폐사", TODAY, { barn: "자돈사", n: 1 }); r.id = "X1"; save() });
  await both();
  await p2.evaluate(() => { SY.url0 = SY.url; SY.url = "http://localhost:1"; sySave(); const r = state.records.find(x => x.id === "X1"); r.data.n = 5; save(); clearTimeout(syT); syDiff() });
  await p1.evaluate(() => { state.records = state.records.filter(x => x.id !== "X1"); save() });
  await sync(p1);
  await p2.evaluate(async () => { await syQ(() => {}); SY.url = SY.url0; sySave() });
  await both();
  const x1 = p => p.evaluate(() => { const r = state.records.find(x => x.id === "X1"); return r ? r.data.n : null });
  ok("B. 삭제 vs 오프라인 수정 → 두 휴대폰이 같은 결과", (await x1(p1)) === (await x1(p2)), true);
  console.log("   B 결과(1·2):", await x1(p1), await x1(p2));

  // C. 저장 뒤 1.2초 안에 받기가 먼저 돌면(1분 받기·화면 열 때) 내 수정이 사라지는가
  await p1.evaluate(async () => { const r = addRecord("폐사", TODAY, { barn: "자돈사", n: 1 }); r.id = "Y1"; save() });
  await both();
  await p2.evaluate(() => { state.records.find(x => x.id === "Y1").data.n = 2; save() });
  await sync(p2); // 서버 = 2
  const c = await p1.evaluate(async () => { state.records.find(x => x.id === "Y1").data.n = 3; state.records.find(x => x.id === "Y1").data.memo = "1번 수정"; save(); await syPull(); clearTimeout(syT); syDiff(); await syQ(() => {}); const r = state.records.find(x => x.id === "Y1"); return [r.data.n, r.data.memo || ""] });
  await both();
  const y = await p2.evaluate(() => { const r = state.records.find(x => x.id === "Y1"); return [r.data.n, r.data.memo || ""] });
  console.log("   C 휴대폰1 직후:", c, " 휴대폰2:", y);
  ok("C. 방금 저장한 내 수정이 받기에 덮이지 않음", c, [3, "1번 수정"]);

  // D. 새 기록을 저장하고 1.2초 안에 받기 → 새 기록은 남는가(서버에 없음)
  const d = await p1.evaluate(async () => { const r = addRecord("폐사", TODAY, { barn: "분만사", n: 1 }); r.id = "Z1"; save(); await syPull(); return state.records.some(x => x.id === "Z1") });
  ok("D. 새 기록 저장 직후 받기 → 그대로", d, true);

  // E. 모돈: 휴대폰1 위치 변경, 휴대폰2 메모 → 동시에
  await p1.evaluate(() => { state.sows.push({ id: "S-9", loc: "교배사", baseParity: 1 }); save() });
  await both();
  await p1.evaluate(() => { state.sows.find(s => s.id === "S-9").loc = "임신사 1동"; save() });
  await p2.evaluate(() => { state.sows.find(s => s.id === "S-9").memo = "다리 절음"; save() });
  await both();
  const s9 = p => p.evaluate(() => { const s = state.sows.find(s => s.id === "S-9"); return [s.loc, s.memo || ""] });
  console.log("   E 모돈(1·2):", await s9(p1), await s9(p2));

  await b.close(); srv.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
