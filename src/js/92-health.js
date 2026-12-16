// ---- 데이터 상태 감시(저사양 기기): 기록 수 · 이 휴대폰 저장 용량(브라우저 한도 약 5MB) · 화면 그리기 시간 → 대표 설정에 표시, 주의면 하루 한 번 알림 ----
function health() {
  let kb = 0,
    okb = 0;
  try {
    // 저장 공간 한도(약 5MB)는 주소(yeemee4.github.io)마다 하나 → 본서버·시험용·초기 등록 앱이 함께 씀.
    // 전체를 세고, 그중 다른 앱(시험용 farm-test-* 등) 몫을 따로 보여 줌 (밤 점검 2026-12-17)
    const other = k => /^farm-(test-|demo-|proto-|sync)/.test(k) && !k.startsWith(KEY) && !k.startsWith(SYNC_KEY);
    let c = 0,
      o = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i),
        n = k.length + (localStorage.getItem(k) || "").length;
      c += n;
      if (other(k)) o += n;
    }
    kb = Math.round((c * 2) / 1024);
    okb = Math.round((o * 2) / 1024);
  } catch (e) {} // 브라우저는 글자당 2바이트로 셈
  const ms = RT.length ? Math.round(RT.slice().sort((a, b) => a - b)[Math.floor(RT.length / 2)]) : 0,
    n = state.records.length;
  const warn = [
    kb > 3500 && t("저장 용량이 한도(약 5MB)에 가깝습니다"),
    ms > 700 && t("화면이 느려졌습니다"),
    n > 15000 && t("기록이 많습니다")
  ].filter(Boolean);
  return { n, kb, okb, ms, warn };
}
function healthBox() {
  const H = health(),
    c = H.warn.length ? "var(--red)" : "var(--good)";
  return `<div class="sec-t">${t("데이터 상태")}</div><div class="panel"><div class="setrow"><span>${t("기록")}</span><b>${H.n.toLocaleString()}${t("건")}</b></div>
  <div class="setrow"><span>${t("이 휴대폰 저장 용량")}</span><b>${(H.kb / 1024).toFixed(1)}MB / ${t("약")} 5MB</b></div>${H.okb > 100 ? `<div class="setrow"><span><small class="sow-meta">${t("그중 같은 주소의 다른 앱(시험용 등)")}</small></span><b>${(H.okb / 1024).toFixed(1)}MB</b></div>` : ""}
  <div class="setrow"><span>${t("화면 그리기")}</span><b>${H.ms}ms</b></div>
  <p class="sow-meta" style="color:${c}">${H.warn.length ? "⚠ " + H.warn.join(" · ") + " — " + (H.okb > H.kb / 3 ? t("다른 앱(시험용 등)의 기록이 공간을 많이 씁니다. 이 휴대폰에서 그 앱을 열어 기록을 비우세요") : t("오래된 기록 보관함을 검토할 때입니다")) : t("정상입니다")}</p></div>`;
}
setTimeout(() => {
  try {
    const H = health(),
      k = KEY + "-healthwarn";
    if (!IS_DEMO && H.warn.length && can("admin") && localStorage.getItem(k) !== TODAY) {
      localStorage.setItem(k, TODAY);
      toast("⚠ " + H.warn.join(" · ") + " · " + t("설정 › 데이터 상태"));
    }
  } catch (e) {}
}, 8000);
