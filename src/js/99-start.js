/* ================= 시작 ================= */
state = load();
if (!state || state.v !== 7) {
  makeState("farm");
}
try {
  ME = localStorage.getItem(SKEY);
} catch (e) {}
{
  const ad = (state.accounts || []).find(a => a.id === "a1");
  if (ad && ad.pin === "0000") {
    ad.pin = "9368";
    save();
  }
}
// 새로 생긴 재고 품목(주사침 등) 채우기
{
  const have = new Set(state.items.map(x => x.name));
  let n = state.items.length;
  FARM.items.forEach(([name, cat, unit, par, withdraw]) => {
    if (!have.has(name)) state.items.push({ id: "i" + ++n + "x", name, cat, unit, par, withdraw });
  });
}
syncLists();
state.cfgSt = state.cfgSt || { ...CFG.st };
state.tasks = state.tasks || [];
state.todoLog = state.todoLog || {};
(IS_DEMO ? Promise.resolve(true) : gateOK()).then(ok => (ok ? render() : renderGate()));   // 시연용은 입장 키 없음
window.addEventListener("hashchange", () => {
  if (/key=/.test(location.hash)) gateOK().then(ok => (ok ? render() : renderGate(true)));
});
// 날짜가 바뀌면 새로 열기: TODAY 는 앱을 열 때 한 번 정해짐 → 켜 둔 채 자정을 넘기면(휴대폰 백그라운드·TV)
// 다음 날 아침 입력이 어제 날짜로 저장되고 할 일·아침 점검·마감도 어제로 남던 것(밤 점검 2026-12-03)
function dayRoll() {
  if (IS_SETUP || fmt(new Date()) === TODAY) return;
  const a = document.activeElement,
    busy =
      (tab === "input" && ui.in) ||
      ui.sa ||
      ui.ba ||
      document.querySelector("#sheetRoot .sheet") ||
      (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName));
  if (busy && document.visibilityState === "visible") {
    if (!dayRoll.told) toast(t("날짜가 바뀌었습니다. 이 입력을 마치면 오늘 날짜로 새로 열립니다."));
    dayRoll.told = true;
    return; // 입력 중이면 1분 뒤 다시 확인
  }
  try {
    if (document.body.classList.contains("tv")) sessionStorage.setItem("farm-tv", tab); // TV 는 새로 열어도 TV 로
  } catch (e) {}
  location.reload();
}
// 자정에 새로 연 TV: TV 화면으로 돌아감(전체 화면은 누를 때만 되는 브라우저 규칙이라 빠짐 · 화면 꺼짐 막기는 다시 요청)
try {
  const tvk = sessionStorage.getItem("farm-tv");
  if (tvk) {
    sessionStorage.removeItem("farm-tv");
    setTimeout(() => {
      if (!me()) return;
      tab = tvk;
      document.body.classList.add("tv");
      try {
        if (navigator.wakeLock)
          navigator.wakeLock
            .request("screen")
            .then(l => (ui.wl = l))
            .catch(() => {});
      } catch (e) {}
      render();
    }, 800);
  }
} catch (e) {}
setInterval(dayRoll, 60e3);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") dayRoll();
});
