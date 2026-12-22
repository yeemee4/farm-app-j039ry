// 모돈 번호 고치기 시험: node tools/test-rename.js (밤 점검 2026-12-20)
// 모돈 추가(61a)로 만든 모돈의 번호를 기본 정보에서 고친 뒤 다른 모돈을 또 추가해도, 옛 번호 모돈이 다시 생기지 않고 기록이 새 번호에 남는지
const { chromium } = require("playwright"), fs = require("fs");
const ROOT = require("path").join(__dirname, ".."), PAGE = ROOT + "/" + (process.env.PG || "test/index.html"), GATE = fs.readFileSync(ROOT + "/index.html", "utf8").match(/const GATE\s*=\s*"([0-9a-f]{64})"/)[1];
let fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want), p = g === w; if (!p) fail++; console.log((p ? "PASS " : "FAIL ") + name + (p ? "" : "\n  기대 " + w + "\n  실제 " + g)); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
  await p.addInitScript(g => { if (!sessionStorage.getItem("x")) { localStorage.clear(); localStorage.setItem("farm-gate", g); sessionStorage.setItem("x", 1) } }, GATE);
  await p.goto("file://" + PAGE); await p.waitForTimeout(1500);
  await p.click(`.accbtn:has-text("대표")`); for (const c of "9368") await p.click(`[data-a=pinKey][data-v="${c}"]`);
  await p.waitForTimeout(400);
  const add = (barn, no, cols) => p.evaluate(([barn, no, cols]) => { tab = "sows"; A.sowAdd(); A.saBarn(barn); const st = [...document.querySelectorAll("[data-a=iniStall]")].map(x => x.dataset.v).find(v => !state.sows.some(s => s.loc === barn && String(s.stall) === v.split("|")[1])); A.iniStall(st); document.querySelector("#saNo").value = no; A.saNoOk(); ui.sa.d.cols = cols; A.saSave(); }, [barn, no, cols]);
  await add("교배사", "7-501", { 1: { m1: "0102", f: "0426", tot: "13", st: "1", w: "0524", wn: "11" } });
  const count = id => p.evaluate(id => [state.sows.filter(s => s.id === id).length, state.records.filter(r => r.data && r.data.sow === id).length], id);
  ok("모돈 추가: 7-501 모돈 1 · 기록 4", await count("7-501"), [1, 4]);
  // 모돈 상세 › 기본 정보에서 번호 7-501 → 7-502 로 고침
  const ren = await p.evaluate(() => { ui.sowId = "7-501"; tab = "sow"; A.peOpen(); render(); if (!document.querySelector("#peId") && A.sowView) { A.sowView("app"); render(); } return { pe: !!ui.pe, field: !!document.querySelector("#peId") }; });
  ok("기본 정보 열림(번호 칸)", ren, { pe: true, field: true });
  await p.evaluate(() => { const i = document.querySelector("#peId"); if (i) i.value = "7-502"; A.peSave(); });
  ok("번호 고친 뒤: 7-501 없음 · 7-502 에 기록 4", [await count("7-501"), await count("7-502")], [[0, 0], [1, 4]]);
  // 다른 모돈을 또 추가
  await add("교배사", "7-601", { 1: { m1: "0110" } });
  ok("다른 모돈 추가 뒤에도: 옛 번호 모돈 안 생김 · 기록은 7-502 에 · 카드도 새 번호", [await count("7-501"), await count("7-502"), await p.evaluate(() => Object.keys(state.setup.cards).filter(k => /^7-5/.test(k)).join(","))], [[0, 0], [1, 4], "7-502"]);
  ok("오류 없음", errs.slice(0, 3), []);
  await b.close(); console.log(fail ? `${fail}개 실패` : "모두 통과"); process.exit(fail ? 1 : 0);
})();
