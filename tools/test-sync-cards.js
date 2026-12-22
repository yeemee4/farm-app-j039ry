// 휴대폰 2대 모돈 추가(61a) 동시 저장 시험: node tools/test-sync-cards.js (밤 점검 2026-12-21)
// 두 사람이 받기 전에 각자 모돈을 추가 → 카드는 한쪽이 덮일 수 있지만(설정 객체 통째 동기화) 기록은 지워지면 안 됨 — 그 뒤 모돈을 또 추가해도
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

  // 두 사람이 받기 전에 각자 모돈 추가(61a) 저장 — 카드·기록이 두 휴대폰 모두 남는가
  const add = (p, barn, no, cols) => p.evaluate(([barn, no, cols]) => { tab = "sows"; A.sowAdd(); A.saBarn(barn); const st = [...document.querySelectorAll("[data-a=iniStall]")].map(x => x.dataset.v).find(v => !state.sows.some(s => s.loc === barn && String(s.stall) === v.split("|")[1])); A.iniStall(st); document.querySelector("#saNo").value = no; A.saNoOk(); ui.sa.d.cols = cols; A.saSave(); }, [barn, no, cols]);
  for (const p of [p1, p2]) await p.evaluate(() => { ME = state.accounts.find(a => a.id === SY.acc) ? SY.acc : ME; tab = "home"; render(); });
  const login = async (p, acc, pin) => { await p.evaluate(([acc, pin]) => { ME = acc; localStorage.setItem(SKEY, acc); render(); }, [acc, pin]); };
  await login(p1, "a1"); await login(p2, "w1");
  await add(p1, "교배사", "7-701", { 1: { m1: "0102", f: "0426", tot: "13", st: "1", w: "0524", wn: "11" } });
  await add(p2, "임신사 1동", "7-801", { 1: { m1: "0105", f: "0429", tot: "12", w: "0527", wn: "10" } });
  await both(); await both();
  const look = p => p.evaluate(() => ["7-701", "7-801"].map(id => [state.sows.filter(s => s.id === id).length, state.records.filter(r => r.data && r.data.sow === id).length, !!(state.setup && state.setup.cards && state.setup.cards[id])]));
  const r1 = await look(p1), r2 = await look(p2);
  ok("동시 추가 뒤 두 휴대폰 모두 두 모돈·기록 4건씩", [r1.map(x => x.slice(0, 2)), r2.map(x => x.slice(0, 2))], [[[1, 4], [1, 4]], [[1, 4], [1, 4]]]);
  // 그 뒤 휴대폰1 이 모돈 하나 더 추가(카드로 기록 다시 만들기) → 휴대폰2 모돈 기록이 남는가
  await add(p1, "교배사", "7-702", { 1: { m1: "0110" } });
  await both(); await both();
  const q1 = await look(p1), q2 = await look(p2);
  ok("하나 더 추가한 뒤에도 두 모돈 기록 4건씩 남음(카드 덮인 모돈 기록도)", [q1.map(x => x.slice(0, 2)), q2.map(x => x.slice(0, 2))], [[[1, 4], [1, 4]], [[1, 4], [1, 4]]]);
  await b.close(); srv.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
