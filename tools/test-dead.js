// 폐사 입력 시험(분만사 = 모돈 복별, 돈군 돈사 = 방별, 62b): node tools/test-dead.js
const { chromium } = require("playwright"), assert = require("assert"), path = require("path");
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ timezoneId: "Asia/Seoul" })).newPage();
  const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("dialog", d => d.accept());
  await p.goto("file://" + path.resolve(__dirname, "../test/index.html"));
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const ad = state.accounts.find(a => a.role === "admin"), o = {};
    state.user = ad.name; ME = ad.id;
    const old = (ty, d, x) => { const r = addRecord(ty, addDays(TODAY, -d), x); r.createdAt = addDays(TODAY, -d) + "T00:00:00.000Z"; };
    const k1 = batchKey(addDays(TODAY, -50)), k2 = batchKey(addDays(TODAY, -57));
    state.records = []; state.penAge = {}; state.penN = {}; state.penNAt = {}; state.penFrom = {};
    state.mbatches = [k1, k2].map(k => ({ k, age: bAgeAt(k, addDays(TODAY, -2)), n: 100, at: addDays(TODAY, -2) }));
    state.penOf = { "자돈사|8": k2 };
    state.sows = [["A-1", "분만사"], ["A-2", "교배사"]].map(([id, loc]) => ({ id, loc, stall: "1", baseParity: 3 }));
    old("분만", 8, { sow: "A-1", live: 12, still: 0, mum: 0 });
    setPenN("자돈사|8", 28); save();
    const put = (v, n, cause) => { openInput("폐사"); A.deadAt(v); Object.assign(ui.in.fv, { n, cause: cause || "압사" }); doSave(); };
    put("분만사|1|A-1", 2); o.litter = weanGuess("A-1");
    put("자돈사|8|", 3); o.pen = penCnt("자돈사", "8");
    const h = k => { const x = batches().find(y => y.k === k); return bHeads(x, bAge(x)); };
    o.bat = [h(k1), h(k2)]; // 방의 돈군에서만 빠짐
    put("분만사|1|A-1", 50); o.warn = !!ui.in.warn; A.deadBack();
    put("교배사|1|A-2", 1); o.ask = !!ui.in.warn; doSave(true); o.gone = !activeSows().some(s => s.id === "A-2");
    state.records = state.records.filter(r => r.data.sow !== "A-2"); save(); o.back = activeSows().some(s => s.id === "A-2");
    put("분만사||", 1); o.none = recsOf("폐사").some(r => !r.data.pen && !r.data.sow);
    return o;
  });
  assert.deepStrictEqual(r, { litter: 10, pen: 25, bat: [100, 97], warn: true, ask: true, gone: true, back: true, none: true });
  // 분만사 빈 칸에 이유자돈 모아 두기(62c): 넣기 → 폐사만큼 빠짐 → 일부 옮기기 → 모돈이 들어오면 비움
  const w = await p.evaluate(() => {
    const o = {}, n = id => wpCnt("분만사", id);
    openStall("분만사", "3"); o.opt = !!$('[data-a="wpNew"]') && !!$('[data-a="stallNew"]');
    A.wpNew("분만사|3"); $("#wpN").value = 15; A.wpSave("분만사|3"); o.put = n("3");
    openInput("폐사"); A.deadAt("분만사|3|"); o.stage = ui.in.fv.stage; Object.assign(ui.in.fv, { n: 2, cause: "허약" });
    return new Promise(r => setTimeout(r, 20)).then(() => {
      doSave(); o.dead = n("3");
      A.wpMove("분만사|3|자돈사"); $("#wpM").value = 5; A.wpTo("분만사|3|자돈사|2"); o.mv = [n("3"), penCnt("자돈사", "2")];
      A.wpMove("분만사|3|분만사"); $("#wpM").value = 99; A.wpTo("분만사|3|분만사|4"); o.over = [n("3"), n("4")];
      closeSheet(); A.wpSow("분만사|3"); o.sow = n("3"); closeSheet();
      return o;
    });
  });
  assert.deepStrictEqual(w, { opt: true, put: 15, stage: "이유자돈", dead: 13, mv: [8, 5], over: [8, 0], sow: 0 });
  // 직원(네팔어) 화면에 한글이 안 남음
  const ko = await p.evaluate(() => {
    const w = state.accounts.find(a => a.role === "worker" && a.active !== false) || (state.accounts.push({ id: "w9", name: "Ram", role: "worker", lang: "ne", pin: "0" }), state.accounts[state.accounts.length - 1]);
    w.lang = "ne"; state.user = w.name; ME = w.id; render(); ui.in = null; openInput("폐사");
    const a = $("#view").innerText; A.deadAt("분만사|1|A-1"); return (a + $("#view").innerText).match(/[가-힣]+/g);
  });
  console.log("네팔어 화면 한글:", ko);
  assert.deepStrictEqual(errs, []);
  await b.close();
  console.log("모두 통과");
})().catch(e => { console.error(e.message); process.exit(1); });
