// 인계 메모 자동 번역(서버 hoTranslate) 시험: node tools/test-memo-tr.js — 가짜 구글 환경, 번역은 ‘[언어] 원문’
const { makeGas } = require("./gas-mock.js"), assert = require("assert");
const g = makeGas(), C = g.ctx, post = q => JSON.parse(C.doPost({ postData: { contents: JSON.stringify(q) } }).s);
const ph = "a".repeat(64);
assert(post({ a: "init", farm: "bidam", accounts: [{ id: "a1", name: "대표", role: "admin", ph }] }).ok);
const token = post({ a: "login", farm: "bidam", acc: "a1", ph }).token;
const push = L => post({ a: "push", token, rows: [{ farm: "bidam", k: "key", id: "handover", j: JSON.stringify(L) }] });
const tr = since => post({ a: "pull", token, farm: "bidam", since: since || 0 }).rows.filter(r => r.id.startsWith("hoTr")).map(r => [r.id, JSON.parse(r.j).tr]);
const A = { id: "m1", text: "분만틀 세척" }, B = { id: "m2", text: "पानी आउँदैन" }, D = { id: "m3", text: "새끼 다듬기 / पाठाको उपचार" };
const r1 = push([A, B, D]);
assert(r1.ok);
assert.deepStrictEqual(tr(), [["hoTr§m1", "[ne] 분만틀 세척"], ["hoTr§m2", "[ko] पानी आउँदैन"]]);
assert.strictEqual(tr(r1.cursor).length, 2); // 보낸 휴대폰도 다음 받기 때 번역을 받음
const r2 = push([A, B, D]); // 그대로면 다시 번역 안 함
assert.strictEqual(tr(r2.cursor).length, 0);
push([{ ...A, text: "분만틀 소독" }, B, D]); // 고치면 그 메모만 다시
assert.deepStrictEqual(tr(r2.cursor), [["hoTr§m1", "[ne] 분만틀 소독"]]);
C.LanguageApp.translate = () => { throw new Error("x") }; // 번역이 안 돼도 메모는 저장
assert(push([{ id: "m9", text: "새 메모" }]).ok);
assert(post({ a: "pull", token, farm: "bidam", since: 0 }).rows.find(r => r.id === "handover").j.includes("새 메모"));
console.log("모두 통과");
