// 휴대폰 2대 동시 수정 시험: node tools/test-sync2.js  (밤 점검 2026-11-30)
// ① 한쪽 기록이 다른 쪽에 감 ② 같은 기록을 두 대가 고침(한 대는 오프라인) → 두 대가 같은 값으로 맞춰짐
// ③ 오프라인에서 지움 vs 온라인에서 고침 → 다시 연결하면 지움으로 맞춰짐 ④ 온라인에서 지움 vs 오프라인에서 고침 → 고친 쪽이 살아남고 두 대 같음
// ⑤ 같은 날 할 일 체크를 서로 다른 항목에 동시에 → 둘 다 남음 ⑥ 같은 모돈의 다른 칸을 동시에(위치·메모) → 두 대 같은 값(나중 것 · 지금은 모돈 한 마리 통째로라 먼저 보낸 위치 변경이 사라짐, 보고서 2026-11-30 오후)
// ⑦ 오프라인 30건 쌓고 다시 연결 → 다른 휴대폰에 30건 모두 · 겹침 없음
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http");
const { makeGas } = require("./gas-mock.js");
const PAGE = path.join(__dirname, "../test/index.html"), GATE = fs.readFileSync(PAGE, "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
let fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want), p = g === w; if (!p) fail++; console.log((p ? "PASS " : "FAIL ") + name + (p ? "" : "\n  기대 " + w + "\n  실제 " + g)) };
const PORT = 8797, URL = "http://localhost:" + PORT;
(async () => {
  const g = makeGas(), C = g.ctx, post = q => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(q) } }).s);
  const srv = http.createServer((q, s) => { let b = ""; q.on("data", c => (b += c)); q.on("end", () => { s.writeHead(200, { "Access-Control-Allow-Origin": "*" }); s.end(C.doPost({ postData: { contents: b } }).s) }) }).listen(PORT);
  const b = await chromium.launch();
  const phone = async () => { const p = await b.newPage(); p.on("pageerror", e => console.log("페이지 오류", e.message));
    await p.addInitScript(g => { localStorage.clear(); localStorage.setItem("farm-gate", g); window.confirm = () => true }, GATE);
    await p.goto("file://" + PAGE); await p.waitForTimeout(1200); return p };
  const join = (p, acc, pin) => p.evaluate(async ([acc, pin, U]) => { SY.url = U; sySave(); await A.syJoin(null, true);
    const L = await syCall({ a: "login", acc, ph: pinHash(acc, pin), farm: syFarm() }); SY.token = L.token; SY.acc = acc; ME = acc; sySave(); await syPull() }, [acc, pin, URL]);
  const p1 = await phone(); const [h1, h2] = await p1.evaluate(() => [pinHash("a1", "5678"), pinHash("w1", "8642")]);
  post({ a: "init", farm: "bidam", accounts: [{ id: "a1", name: "대표", role: "admin", ph: h1, pinLen: 4 }, { id: "w1", name: "팀장", role: "lead", farm: "bidam", ph: h2, pinLen: 4 }] });
  await join(p1, "a1", "5678");
  const p2 = await phone(); await join(p2, "w1", "8642");
  // 보내기·받기 끝까지 기다림
  const push = p => p.evaluate(async () => { syDiff(); await syQ(() => {}) });
  const pull = p => p.evaluate(async () => { await syPull() });
  const off = p => p.evaluate(() => { window._u = SY.url; SY.url = "http://localhost:1" });
  const on = p => p.evaluate(() => { SY.url = window._u });
  const rec = (p, id) => p.evaluate(id => { const r = state.records.find(x => x.id === id); return r ? r.data.n : null }, id);
  const add = (p, id, n) => p.evaluate(([id, n]) => { const r = addRecord("폐사", TODAY, { barn: "자돈사", n, cause: "허약" }); r.id = id; save() }, [id, n]);
  const edit = (p, id, n) => p.evaluate(([id, n]) => { const r = state.records.find(x => x.id === id); r.data = { ...r.data, n }; r.edited = true; save() }, [id, n]);
  const del = (p, id) => p.evaluate(id => { state.records = state.records.filter(x => x.id !== id); save() }, id);

  // ①
  await add(p1, "s1", 1); await add(p1, "s2", 2); await add(p1, "s3", 3); await push(p1); await pull(p2);
  ok("① 대표 휴대폰 기록 3건이 팀장 휴대폰에", [await rec(p2, "s1"), await rec(p2, "s2"), await rec(p2, "s3")], [1, 2, 3]);
  // ② 같은 기록: p1 오프라인에서 5로, p2 온라인에서 7로 → p1 다시 연결(받기 → 보내기) → p2 받기
  await off(p1); await edit(p1, "s1", 5); await push(p1);
  await edit(p2, "s1", 7); await push(p2);
  await on(p1); await pull(p1); await push(p1); await pull(p2); await pull(p1);
  const a2 = [await rec(p1, "s1"), await rec(p2, "s1")];
  ok("② 같은 기록 동시 수정 → 두 대 같은 값(나중에 보낸 오프라인 쪽 5)", a2, [5, 5]);
  // ③ p1 오프라인에서 s2 지움, p2 온라인에서 s2 고침 → p1 연결
  await off(p1); await del(p1, "s2"); await push(p1);
  await edit(p2, "s2", 9); await push(p2);
  await on(p1); await pull(p1); await push(p1); await pull(p2); await pull(p1);
  ok("③ 오프라인 지움 vs 온라인 고침 → 두 대 모두 지워짐", [await rec(p1, "s2"), await rec(p2, "s2")], [null, null]);
  // ④ p2 온라인에서 s3 지움, p1 오프라인에서 s3 고침 → p1 연결
  await off(p1); await edit(p1, "s3", 4); await push(p1);
  await del(p2, "s3"); await push(p2);
  await on(p1); await pull(p1); await push(p1); await pull(p2); await pull(p1);
  ok("④ 온라인 지움 vs 오프라인 고침 → 고친 기록이 두 대 모두에(같음)", [await rec(p1, "s3"), await rec(p2, "s3")], [4, 4]);
  // ⑤ 할 일 체크(설정 객체 안 항목) 서로 다른 것
  const chk = (p, k) => p.evaluate(k => { state.todoLog = state.todoLog || {}; state.todoLog[k] = { at: new Date().toISOString(), by: ME }; save() }, k);
  await chk(p1, "x|A"); await chk(p2, "x|B"); await push(p1); await push(p2); await pull(p1); await pull(p2);
  const has = p => p.evaluate(() => [!!(state.todoLog || {})["x|A"], !!(state.todoLog || {})["x|B"]]);
  ok("⑤ 할 일 체크 동시에(다른 항목) → 두 대 모두 둘 다", [await has(p1), await has(p2)], [[true, true], [true, true]]);
  // ⑥ 같은 모돈 다른 칸
  await p1.evaluate(() => { state.sows.push({ id: "9-001", baseParity: 1, loc: "교배사", breed: "LY" }); save() }); await push(p1); await pull(p2);
  await p1.evaluate(() => { state.sows.find(s => s.id === "9-001").loc = "임신사 1동"; save() });
  await p2.evaluate(() => { state.sows.find(s => s.id === "9-001").memo = "다리 절음"; save() });
  await push(p1); await push(p2); await pull(p1); await pull(p2);
  const sw = p => p.evaluate(() => { const s = state.sows.find(x => x.id === "9-001"); return [s.loc, s.memo || ""] });
  const s1 = await sw(p1), s2 = await sw(p2);
  ok("⑥ 같은 모돈 위치·메모 동시 수정 → 두 대 같은 값", JSON.stringify(s1) === JSON.stringify(s2), true);
  console.log("   ⑥ 결과(참고):", JSON.stringify(s1), "← 위치와 메모가 둘 다 남았는지");
  // ⑦ 오프라인 30건
  await off(p1);
  for (let i = 0; i < 30; i++) await add(p1, "o" + i, 1);
  await push(p1);
  const pend = await p1.evaluate(() => Object.keys(SY.out).filter(k => k.startsWith("rec|o")).length);
  await on(p1); await push(p1); await pull(p2);
  const n2 = await p2.evaluate(() => state.records.filter(r => /^o\d+$/.test(r.id)).length);
  const dup = await p2.evaluate(() => state.records.length - new Set(state.records.map(r => r.id)).size);
  ok("⑦ 오프라인 30건 → 못 보낸 목록 30 → 연결 뒤 팀장 휴대폰 30건 · 겹침 0", [pend, n2, dup], [30, 30, 0]);
  await b.close(); srv.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
