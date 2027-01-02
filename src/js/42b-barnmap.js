/* ===== 돈사 배치도: 실제 비율로 스톨을 그리고 칸마다 버튼 =====
   칸 누르면: 모돈 정보 · 오늘 급여량 ±0.1 수동 조정(이유) · 옮기기 · 모돈 상세 / 빈 칸이면 모돈 넣기.
   s.stall = "A5" (없으면 번호 순서로 빈 칸에 자동 배치해 보여 줌 = 가배치). 모돈 탭 [배치도] · 현황판 칸 '돈사 배치도' */
function barnLayout(b) {
  const L = FARM.layout[b];
  if (!L) return null;
  if (!L.auto) return L;
  const [r, n, cw, cd] = L.auto,
    ai = 1.0,
    W = n * cw + 1.6,
    rows = [],
    H = 0.6 + r * cd + (r - 1) * ai + 0.8;
  for (let i = 0; i < r; i++)
    rows.push({
      id: String.fromCharCode(65 + i),
      x: 0.2,
      y: 0.6 + i * (cd + ai),
      n,
      cw,
      cd,
      from: "right",
      head: i % 2 ? "up" : "down"
    });
  return {
    sure: false,
    w: W,
    h: H,
    rows,
    areas: r > 1 ? [{ x: 0.2, y: 0.6 + cd, w: W - 0.2, h: ai, l: "통로", aisle: 1 }] : [],
    door: { x: W, y: 0.6 + cd + ai / 2 }
  };
}
// 칸 번호: 숫자만(n1 부터 줄을 따라 +1) · n1 없는 줄(가배치 auto)은 예전처럼 줄 이름+번호
const stallNo = (r, k) => (r.n1 ? String(r.n1 + k) : r.id + (k + 1));
// 배치도 배율: 처음엔 돈사 전체가 한 화면(폭·높이)에 들어오게, ＋－ 는 그 몇 배(대표 요청 2026-11-01)
const fitZ = L =>
  Math.max(
    6,
    Math.floor(
      Math.min(
        (Math.min(innerWidth, 900) - 60) / (L.w + (L.annex ? L.annex.w : 0) + 2.4),
        (innerHeight * 0.62) / (L.h + 2.4)
      )
    )
  );
function stallsOf(b) {
  const L = barnLayout(b);
  if (!L) return [];
  const S = [];
  L.rows.forEach(r => {
    for (let k = 0; k < r.n; k++) {
      if (r.v) {
        const y = r.from === "bottom" ? r.y + (r.n - 1 - k) * r.cw : r.y + k * r.cw;
        S.push({ id: stallNo(r, k), row: r.id, x: r.x, y, w: r.cd, h: r.cw, head: r.head, v: 1 });
      } else {
        const x = r.from === "right" ? r.x + (r.n - 1 - k) * r.cw : r.x + k * r.cw;
        S.push({ id: stallNo(r, k), row: r.id, x, y: r.y, w: r.cw, h: r.cd, head: r.head });
      }
    }
  });
  return S;
}
function barnOcc(b) {
  const S = stallsOf(b),
    occ = {},
    ids = new Set(S.map(x => x.id)),
    sows = activeSows()
      .filter(s => s.loc === b)
      .sort((a, c) => a.id.localeCompare(c.id)),
    left = [];
  sows.forEach(s => {
    if (s.stall && ids.has(s.stall) && !occ[s.stall]) occ[s.stall] = { s, auto: false };
    else left.push(s);
  });
  const free = S.filter(x => !occ[x.id] && !wpCnt(b, x.id)); // 이유자돈 모아 둔 칸(62c)에는 자동으로 안 놓음
  left.forEach((s, i) => {
    if (free[i]) occ[free[i].id] = { s, auto: true };
  });
  return { S, occ, over: Math.max(0, left.length - free.length) };
}
const BM_BARNS = () => Object.keys(FARM.layout);
function stallLook(s, b) {
  const i = statusOf(s),
    st = sowState(s.id),
    g = typeof gestFeed === "function" ? gestFeed(s) : null;
  let c = "mate",
    l1 = "",
    l2 = "";
  if (st.stage === "포유") {
    c = "lact";
    l1 = t("포유");
    l2 = diff(st.farrow, TODAY) + t("일");
  } else if (
    i.key === "분만임박" ||
    (st.mate && diff(st.mate, TODAY) >= 105 && (st.stage === "임신" || st.stage === "교배"))
  ) {
    c = "due";
    l1 = "D-" + Math.max(0, 115 - diff(st.mate, TODAY));
    l2 = t("분만");
  } else if (st.stage === "임신") {
    c = "preg";
    l1 = t("임신");
    l2 = diff(st.mate, TODAY) + "";
  } else if (st.stage === "교배") {
    c = "mate";
    l1 = t("교배");
    l2 = diff(st.mate, TODAY) + "";
  } else if (st.stage === "이유") {
    c = "heat";
    l1 = t("이유");
    l2 = diff(st.since, TODAY) + "";
  } else if (st.stage === "후보" && !i.gilt) {
    // 산차만 넣고 번식 기록이 아직 없는 경산돈 = 후보가 아님(대표 2027-01-01)
    c = "heat";
    l1 = i.label;
  } else if (st.stage === "후보") {
    c = "gilt";
    l1 = t("후보");
    l2 = "";
  } else {
    c = "ret";
    l1 = i.label;
    l2 = st.since ? diff(st.since, TODAY) + "" : "";
  }
  // 말로 풀어 쓴 상태 · 다음 일정 · 산차·BCS
  const D = n => (n > 0 ? "D-" + n : n === 0 ? t("오늘") : "D+" + -n);
  let ph = "",
    nx = "";
  if (c === "lact") {
    const d = diff(st.farrow, TODAY);
    ph = `${t("포유")} ${d}${t("일")}`;
    nx = `${t("이유")} ${D(diff(TODAY, weanOn(st.farrow)))}`;
  } else if (c === "due") {
    const gd = diff(st.mate, TODAY);
    ph = `${t("분만")} ${D(115 - gd)}`;
    nx = `${t("분만 예정")} ${kDate(addDays(st.mate, 115)).replace(/\s*\(.*\)/, "")}`;
  } else if (c === "preg") {
    const gd = diff(st.mate, TODAY);
    ph = `${t("임신")} ${gd}${t("일")}`;
    nx = gd < 108 ? `${t("분만사 이동")} ${D(108 - gd)}` : `${t("분만사 이동")} ${t("오늘")}`;
  } else if (c === "mate") {
    const gd = diff(st.mate, TODAY);
    ph = `${t("교배 후")} ${gd}${t("일")}`;
    nx = gd < 21 ? `${t("임신진단")} ${D(21 - gd)}` : `${t("임신진단 시기")}`;
  } else if (c === "heat" && !st.since) {
    ph = t("교배 대기");
    nx = sowNextTxt(s, i)[0]; // 이유 날을 모르는 경산돈: 레규 D−15 처럼 정해진 다음 일
  } else if (c === "heat") {
    const d = diff(st.since, TODAY);
    ph = `${t("이유 후")} ${d}${t("일")}`;
    nx = `${t("발정 예상")} ${D(5 - d)}`;
  } else if (c === "gilt") {
    ph = t("후보돈");
    nx = t("교배 대기");
  } else {
    ph = `${l1}${l2 ? " " + l2 + t("일") : ""}`;
    nx = t("재교배 대기");
  }
  const b2 = typeof lastBCS === "function" ? lastBCS(s.id, TODAY) : null,
    cull = typeof cullWhy === "function" && !!cullWhy(s);
  const lk = {
    c,
    l1,
    l2,
    ph,
    nx,
    par: i.gilt ? 0 : i.parity,
    bcs: b2 ? b2.score : null,
    cull,
    kg: g ? g.kg : null,
    ov: g && g.ov,
    live: st.stage === "포유" ? weanGuess(s.id) : null // 지금 키우는 새끼 = 실산 ± 양자 − 포유 중 폐사(이유 기본값과 같은 수)
  };
  if (lk.c === "heat")
    lk.ph = st.since ? `${t("교배 대기")} · ${t("이유")} ${diff(st.since, TODAY)}${t("일")}` : t("교배 대기");
  else if (lk.c === "mate") {
    const gd = diff(st.mate, TODAY);
    lk.ph = gd >= CFG.returnCheck[0] ? `${t("진단 대기")} · ${gd}${t("일")}` : `${t("교배 후")} ${gd}${t("일")}`;
  } else if (lk.c === "gilt") lk.ph = `${t("후보")} · ${t("교배 대기")}`;
  else if (lk.c === "ret") lk.ph = `${t("재교배 대기")}${st.since ? " · " + diff(st.since, TODAY) + t("일") : ""}`;
  const C = bmCfg();
  if (!C.status) lk.ph = "";
  lk.iss = (bmIssues()[s.id] || []).slice();
  if (C.iss.heat && i.heat) lk.iss.push(["🔥", "발정 관찰"]);
  return lk;
}
// 칸 오른쪽 값: 급여 / 다음 일정 / 산차·BCS
function stallVal(lk) {
  const m = ui.bmInfo || bmCfg().third;
  if (m === "none") return "";
  if (m === "next") return lk.nx;
  if (m === "par") return `${lk.par ? lk.par + t("산") : t("후보")} · BCS ${lk.bcs || "-"}`;
  return lk.live
    ? `${t("새끼")} ${lk.live}${t("두")}`
    : lk.kg
      ? `${t("급여")} ${lk.kg.toFixed(1)}kg${lk.ov ? "*" : ""}`
      : "";
}
// ---- 시계 방향 입식 순서: 첫 입구에서 시작해 돈사 중심 둘레로 시계 방향 ----
function doorsOf(b) {
  const L = barnLayout(b);
  return L.doors || (L.door ? [{ x: L.door.x, y: L.door.y, dir: "left" }] : []);
}
function clockOrder(b) {
  const L = barnLayout(b),
    S = stallsOf(b);
  if (!L) return [];
  const cx = L.w / 2,
    cy = L.h / 2,
    d = doorsOf(b)[0] || { x: cx, y: L.h },
    a0 = Math.atan2(d.y - cy, d.x - cx),
    T = 2 * Math.PI;
  return S.map(x => ({ x, a: (((Math.atan2(x.y + x.h / 2 - cy, x.x + x.w / 2 - cx) - a0) % T) + T) % T }))
    .sort((p, q) => p.a - q.a)
    .map(o => o.x.id);
}
function lastIn(b, occ) {
  const L = (state.lastIn || {})[b];
  if (L && occ[L]) return L;
  const R = recsOf("이동")
    .filter(r => r.data.to === b && r.data.sow)
    .sort((x, y) => (y.createdAt || "").localeCompare(x.createdAt || ""));
  for (const r of R) {
    const e = Object.entries(occ).find(([k, o]) => o.s.id === r.data.sow);
    if (e) return e[0];
  }
  return null;
}
function nextIn(b, k = 3) {
  const { occ } = barnOcc(b),
    O = clockOrder(b);
  if (!O.length) return [];
  const li = lastIn(b, occ);
  if (!li) return []; // 마지막에 넣은 칸을 모르면 짐작해서 표시하지 않음(대표 2027-01-01)
  const st = O.indexOf(li) + 1,
    out = [];
  for (let i = 0; i < O.length && out.length < k; i++) {
    const id = O[(st + i) % O.length];
    if (!occ[id]) out.push(id);
  }
  return out;
}
// 입구 화살표 (모돈 배치도 · 돈군 돈사 배치도 42c 함께 씀)
function bmDoors(L, M, z, mini) {
  let g = "";
  (L.doors || []).forEach(d => {
    if (mini) {
      const k = d.dir === "up" ? [0, 1] : d.dir === "down" ? [0, -1] : d.dir === "right" ? [-1, 0] : [1, 0];
      g += `<path d="M${M(d.x + k[0] * 1.4)} ${M(d.y + k[1] * 1.4)} L${M(d.x)} ${M(d.y)}" stroke="#12A150" stroke-width="${z * 0.35}" stroke-linecap="round" marker-end="url(#mArr)"/>`;
      return;
    }
    if (d.dir === "left" || d.dir === "right") {
      const s3 = d.dir === "right" ? -1 : 1,
        x0 = d.x + s3 * 1.1;
      g += `<path d="M${M(x0)} ${M(d.y)} L${M(d.x - s3 * 0.2)} ${M(d.y)} M${M(d.x) + s3 * 8} ${M(d.y) - 8} L${M(d.x - s3 * 0.2)} ${M(d.y)} L${M(d.x) + s3 * 8} ${M(d.y) + 8}" class="bm-door"/><text x="${M(d.x - s3 * 0.6)}" y="${M(d.y) - 14}" class="bm-dl">${t("입구")}</text>`;
      return;
    }
    const s2 = d.dir === "up" ? 1 : -1,
      y0 = d.y + s2 * 1.1,
      rt = d.x > L.w / 2; // 오른쪽 입구는 글자를 화살표 왼쪽에(오른쪽 끝에서 잘리지 않게)
    g += `<path d="M${M(d.x)} ${M(y0)} L${M(d.x)} ${M(d.y - s2 * 0.2)} M${M(d.x) - 8} ${M(d.y) + s2 * 8} L${M(d.x)} ${M(d.y - s2 * 0.2)} L${M(d.x) + 8} ${M(d.y) + s2 * 8}" class="bm-door"/><text x="${M(d.x) + (rt ? -12 : 12)}" y="${M(d.y - s2 * 0.5)}" class="bm-dl" style="text-anchor:${rt ? "end" : "start"}">${t("입구")}</text>`;
  });
  return g;
}
// ---- 칸 목록형 (‘칸 목록’을 눌렀을 때 · 처음은 어디서나 대표 그림 = 실제 배치, 대표 2027-01-01): 모든 줄을 세로 기둥으로, 실제 순서대로 나란히 · 1번(입구 쪽)이 위 · 칸 = 큰 버튼 ----
// 입구가 늘 아래로 오게 돌린 좌표: 아래 입구가 있으면 그대로, 없으면 오른쪽·왼쪽·위 입구를 아래로 돌림(숫자 = 시계 방향 90도 횟수)
function bmTurn(L) {
  const D = L.doors || (L.door ? [L.door] : []),
    side = d =>
      [
        [L.h - d.y, 0],
        [L.w - d.x, 1],
        [d.y, 2],
        [d.x, 3]
      ].sort((a, b) => a[0] - b[0])[0][1],
    k = D.length ? Math.min(...D.map(side)) : 0,
    W = k % 2 ? L.h : L.w,
    H = k % 2 ? L.w : L.h,
    pt = (x, y) => (k === 0 ? [x, y] : k === 1 ? [L.h - y, x] : k === 2 ? [L.w - x, L.h - y] : [y, L.w - x]),
    box = r => {
      const [a, b] = pt(r.x, r.y),
        [c, d] = pt(r.x + r.w, r.y + r.h);
      return { x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b) };
    };
  return { W, H, box, doors: D.map(d => pt(d.x, d.y)) };
}
// 칸 줄 → 화면 기둥: 입구가 아래인 실제 자리 그대로(왼쪽·오른쪽, 위에서 아래로)
// 모돈 돈사 = 칸(FARM.layout), 돈군 돈사 = 방(FARM.pens 42c) — 목록·작은 배치도·온전한 배치도를 함께 씀(대표 2027-01-01 ‘통일성’)
const bmLay = b => FARM.pens[b] || barnLayout(b),
  bmCells = b => (FARM.pens[b] ? pensOf(b) : stallsOf(b));
function rowColumns(b) {
  const L = bmLay(b);
  if (!L) return [];
  const T = bmTurn(L),
    S = bmCells(b).map(x => ({ ...x, q: T.box(x) }));
  return L.rows
    .map(r => ({ S: S.filter(x => x.row === r.id).sort((a, c) => a.q.y - c.q.y) }))
    .filter(c => c.S.length)
    .sort((a, c) => a.S[0].q.x - c.S[0].q.x);
}
// 입구가 아래인 배치도 그림. big = 누르면 뜨는 온전한 배치도(칸·모돈 번호, 칸 누르기), 아니면 떠 있는 작은 그림
const stallTap = (b, x, o, mode) =>
  mode === "init"
    ? ["iniStall", `${b}|${x.id}`]
    : mode === "bcs"
      ? [o ? "bcsTap" : "", `${b}|${x.id}`]
      : mode === "pick"
        ? [o ? "pick" : "", o ? o.s.id : ""]
        : mode === "dead" // 폐사(62b): 빈 칸도 칸 번호로 적을 수 있음
          ? ["deadAt", `${b}|${x.id}|${o ? o.s.id : ""}`]
          : ["stall", `${b}|${x.id}`];
function bmPlan(b, z, big, mode) {
  const L = bmLay(b),
    pen = !!FARM.pens[b],
    T = bmTurn(L),
    occ = pen ? {} : barnOcc(b).occ,
    M = big ? 30 : 8,
    R = (q, c) => `<rect x="${q.x * z}" y="${q.y * z}" width="${q.w * z}" height="${q.h * z}" class="${c}"/>`,
    tx = (x, y, c, v, f) =>
      `<text x="${x * z}" y="${y * z + f * 0.36}" class="${c}" style="font-size:${f}px">${v}</text>`,
    f = Math.round(0.6 * z * 0.55),
    due = mode === "bcs" ? new Set(bcsDue().map(x => x.s.id)) : null;
  return `<svg viewBox="${-M} ${-M} ${T.W * z + M * 2} ${T.H * z + M * 2 + (big ? 0 : 14)}"${big ? ` class="bm-full"` : ""}>${R({ x: 0, y: 0, w: T.W, h: T.H }, "bm-wall")}${(
    L.areas || []
  )
    .map(a => {
      const q = T.box(a);
      return a.aisle || big
        ? R(q, a.aisle ? "bm-aisle" : "bm-area") +
            (big && a.l && !a.aisle ? tx(q.x + q.w / 2, q.y + q.h / 2, "bm-al", q.h > q.w ? "" : esc(t(a.l)), 11) : "")
        : "";
    })
    .join("")}${bmCells(b)
    .map(x => {
      const q = T.box(x);
      if (pen) {
        const w = penWeeks(b, x.id),
          n = penCnt(b, x.id),
          c = [w != null ? w + t("주령") : "", n ? n + t("두") : ""].filter(Boolean),
          F = Math.min(20, q.h * z * 0.26);
        return `<g class="bm-st pen2 ${c.length ? "on" : "empty"}"${big ? ` data-a="bmTap" data-v="${mode || "penTap"}:${esc(b)}|${x.id}" role="button" tabindex="0"` : ""}>${R(q, "")}${big ? tx(q.x + q.w / 2, q.y + q.h * (c.length ? 0.3 : 0.5), "bm-pn", x.id + t("방"), F) + c.map((v, k) => tx(q.x + q.w / 2, q.y + q.h * (0.57 + k * 0.23), "bm-pi", v, F * 0.72)).join("") : tx(q.x + q.w / 2, q.y + q.h / 2, "bm-pn", x.id, Math.min(13, q.h * z * 0.6))}</g>`;
      }
      const o = occ[x.id],
        y = q.y + q.h / 2,
        wn = o ? 0 : wpCnt(b, x.id),
        [a, v] = stallTap(b, x, o, mode),
        mk = big && o && mode === "pick" ? pickInfo(o.s).cls : big && o && mode === "bcs" ? bcsInfo(o.s, due).cls : "";
      return `<g class="bm-st ${o ? "c-" + stallLook(o.s, b).c : wn ? "c-wean" : "empty"} ${mk}"${big && a ? ` data-a="bmTap" data-v="${a}:${esc(v)}" role="button" tabindex="0"` : ""}>${R(q, "")}${big ? tx(q.x + q.w * 0.25, y, "bm-id2", x.id, f) + (o ? tx(q.x + q.w * 0.67, y, "bm-no2", esc(o.s.id.replace(/^\d+-/, "").replace("이표없음-", "없음")), f) : wn ? tx(q.x + q.w * 0.67, y, "bm-no2", wn + t("두"), f) : "") : ""}</g>`;
    })
    .join("")}${T.doors
    .map(([x, y]) => {
      const p = y * z;
      return (
        (y > T.H / 2
          ? `<path d="M${x * z} ${p + 20}V${p - 2}m-6 7l6 -7l6 7" class="bm-door"/>`
          : `<path d="M${x * z} ${p - (big ? 20 : 7)}V${p + 9}m-5 -6l5 6l5 -6" class="bm-door"/>`) +
        (big
          ? `<text x="${x * z + 12}" y="${y > T.H / 2 ? p + 20 : p - 8}" class="bm-dl" style="text-anchor:start">${t("입구")}</text>`
          : "")
      );
    })
    .join("")}</svg>`;
}
const bmFloat = (b, mode) =>
  `<div class="bl-float"><button type="button" data-a="bmFull" data-v="${esc(b)}|${mode || ""}" aria-label="${t("온전한 배치도 보기")}">${bmPlan(b, 10)}<small>${t("크게 보기")}</small></button></div>`;
function bmFullSheet(b, mode) {
  const L = bmLay(b),
    T = bmTurn(L);
  $("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sh-hd"><h2>${esc(t(b))} ${t("배치도")}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd">${bmPlan(b, Math.min(330 / T.W, (innerHeight * 0.74) / T.H), 1, mode)}</div></div></div>`;
}
function vBarnList(b, mode) {
  const L = barnLayout(b),
    { occ } = barnOcc(b),
    C = rowColumns(b),
    NX = mode === "bcs" || mode === "init" || mode === "dead" ? [] : nextIn(b),
    DE = (T => ({ top: T.doors.some(d => d[1] < T.H / 2), bot: T.doors.some(d => d[1] > T.H / 2) }))(bmTurn(L)),
    due = mode === "bcs" && typeof bcsDue === "function" ? new Set(bcsDue().map(x => x.s.id)) : new Set();
  let h =
    mode === "pick" || mode === "init" || mode === "dead" // init = 설정 › 초기 입력 › 모돈: 아무 칸이나 눌러 고름(65)
      ? ""
      : mode === "bcs"
        ? `<div class="note bl-how bl-room">${t("칸을 누르고 점수를 고르면 바로 저장됩니다. 측정 시점은 모돈 상태로 자동.")}</div>`
        : `<div class="chips bl-info">${[
            ["feed", "급여"],
            ["next", "다음 일정"],
            ["par", "산차·BCS"]
          ]
            .map(
              ([k, l]) =>
                `<button type="button" class="chip ${(ui.bmInfo || (typeof bmCfg === "function" ? bmCfg().third : "feed")) === k ? "on" : ""}" data-a="bmInfo" data-v="${k}">${t(l)}</button>`
            )
            .join("")}</div>`;
  (L.areas || [])
    .filter(a => a.stage)
    .forEach(a => {
      const Bs = liveBatches().filter(x => stagePlan(bAge(x)) === a.stage),
        hd = Bs.reduce((n, x) => n + bHeads(x, bAge(x)), 0);
      h += `<button type="button" class="bl-pen" data-a="bmPen" data-v="${esc(a.stage)}"><b>${esc(t(a.l))}</b><span>${hd}${t("두")} · ${Bs.map(x => esc(bName(x.k).replace(" 돈군", "")) + " " + bAge(x) + t("주령")).join(" · ") || t("비어 있음")}</span><i>›</i></button>`;
    });
  h +=
    `<div class="bl" style="--cols:${C.length}">` +
    C.map(
      (c, ci) =>
        `${ci ? `<div class="bl-aisle">${DE.top ? `<i>▲<br>${t("입구")}</i>` : "<i></i>"}<span>${t("통로")}</span>${DE.bot ? `<i>${t("입구")}<br>▼</i>` : "<i></i>"}</div>` : ""}<div class="bl-col"><div class="bl-h"><b>${ci ? t("오른쪽") : t("왼쪽")}</b><small>${c.S[0].id} → ${c.S[c.S.length - 1].id}</small></div>${c.S.map(
          x => {
            const o = occ[x.id],
              lk = o ? stallLook(o.s, b) : null,
              sel = ui.moving && o && o.s.id === ui.moving;
            const wn = o ? 0 : wpCnt(b, x.id),
              ni = wn ? -1 : NX.indexOf(x.id),
              [ta, tv] = stallTap(b, x, o, mode),
              bc = mode === "bcs" && o ? bcsInfo(o.s, due) : null,
              pk = mode === "pick" && o ? pickInfo(o.s) : null;
            return `<button type="button" class="bl-st ${lk ? "c-" + lk.c : wn ? "c-wean" : "empty"} ${o && o.auto ? "auto" : ""} ${sel ? "sel" : ""} ${ni >= 0 ? "next" : ""} ${bc ? bc.cls : ""} ${pk ? pk.cls : ""}" data-a="${ta}" data-v="${esc(tv)}"><i class="bl-id">${x.id}</i>${o ? `<b>${esc(o.s.id)}${lk.cull ? ' <small class="bl-cull">⚠</small>' : ""}</b><span>${esc(lk.ph)}</span><em>${bc ? bc.txt : pk ? pk.txt : mode === "dead" ? deadDay(b, x.id) || (lk.live != null ? `${t("새끼")} ${lk.live}${t("두")}` : "") : esc(stallVal(lk))}</em>${!mode && lk.iss && lk.iss.length ? `<u class="bl-iss">${lk.iss.map(x => `<i title="${esc(t(x[1]))}">${x[0]}</i>`).join("")}</u>` : ""}` : wn ? `<b>${t("이유자돈")} ${wn}${t("두")}</b><span>${t("모아 둔 새끼")}</span><em>${mode === "dead" ? deadDay(b, x.id) : ""}</em>` : `<span class="bl-em">${ni >= 0 ? `${"①②③"[ni]} ${t("다음 입식")}` : (mode === "dead" && deadDay(b, x.id)) || t("빈 칸")}</span>`}</button>`;
          }
        ).join("")}</div>`
    ).join("") +
    `</div>`;
  return h;
}
// ---- 모돈 기록 입력: 배치도로 고르기 (대상 강조 · 입력함 ✓ · 선택) ----
let PKX = null;
function pickCtx() {
  const I = ui.in,
    F = FORMS[I.type];
  if (!PKX || PKX.k !== I.type + "|" + I.date + "|" + state.records.length) {
    const done = new Set(
      state.records.filter(r => r.type === I.type && r.workDate === I.date && r.data.sow).map(r => r.data.sow)
    );
    PKX = {
      k: I.type + "|" + I.date + "|" + state.records.length,
      done,
      tg: new Set(
        activeSows()
          .filter(s => F.sow.filter(statusOf(s), I.date))
          .map(s => s.id)
      )
    };
  }
  return PKX;
}
function pickInfo(s) {
  const I = ui.in,
    P = pickCtx(),
    sel = I.sel.includes(s.id);
  return {
    cls: sel ? "pk-sel" : P.done.has(s.id) ? "pk-done" : P.tg.has(s.id) ? "pk-tg" : "pk-off",
    txt: sel ? `✔ ${t("선택됨")}` : P.done.has(s.id) ? `✓ ${t("입력함")}` : P.tg.has(s.id) ? t("대상") : ""
  };
}
function vPickMap() {
  const B = BM_BARNS(),
    P = pickCtx(),
    cnt = b => activeSows().filter(s => s.loc === b && P.tg.has(s.id) && !P.done.has(s.id)).length;
  if (!ui.pkBarn || !B.includes(ui.pkBarn)) {
    ui.pkBarn = B.slice().sort((a, c) => cnt(c) - cnt(a))[0];
  }
  const b = ui.pkBarn;
  return (
    `<div class="chipwrap bm-barns">${B.map(x => `<button type="button" class="chip ${x === b ? "on" : ""}" data-a="pkBarn" data-v="${esc(x)}">${esc(t(x))}${cnt(x) ? ` <b>${cnt(x)}</b>` : ""}</button>`).join("")}</div>${bmFloat(b, "pick")}<div class="note bl-how bl-room">${t("진한 칸 = 이 기록 대상 · ✓ 입력함 · 흐린 칸도 누를 수 있음")}</div>` +
    vBarnList(b, "pick")
  );
}
// ---- BCS 입력용 배치도 ----
function bcsInfo(s, due) {
  const r = recsOf("BCS")
    .filter(x => x.data.sow === s.id)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
  if (r && r.workDate === TODAY) return { cls: "bcs-done", txt: `✓ ${t("오늘")} BCS ${r.data.score}` };
  const need = due.has(s.id);
  return {
    cls: need ? "bcs-need" : "",
    txt:
      (r ? `BCS ${r.data.score} · ${kDate(r.workDate).replace(/\s*\(.*\)/, "")}` : t("BCS 없음")) +
      (need ? ` · ${t("측정 필요")}` : "")
  };
}
function bcsWhen(s) {
  const st = sowState(s.id);
  if (st.stage === "이유") return "이유 시";
  if (st.stage === "포유") return "분만 시";
  if ((st.stage === "교배" || st.stage === "임신") && st.mate) {
    const g = diff(st.mate, TODAY);
    return g <= 3 ? "교배 시" : g >= 108 ? "분만 시" : "임신 중";
  }
  return "기타";
}
const bcsHub = on =>
  `<div class="chips">${[
    ["bcsmap", "🗺 BCS 배치도"],
    ["gfeed", "임신돈 급여표"]
  ]
    .map(
      ([k, l]) =>
        `<button type="button" class="chip ${on === k ? "on" : ""}" data-a="tab" data-v="${k}">${t(l)}</button>`
    )
    .join("")}</div>`;
function vBcsMap() {
  const B = BM_BARNS(),
    b = ui.bm && B.includes(ui.bm) ? ui.bm : B[0],
    n = recsOf("BCS").filter(r => r.workDate === TODAY).length;
  return (
    `<div class="pagehd"><button class="back" type="button" data-a="bcsList">‹ BCS ${t("목록 입력")}</button><h2>BCS · ${t("배치도")}</h2></div>${bcsHub("bcsmap")}<div class="banner info"><b>${t("오늘 측정")} ${n}${t("두")}</b><span>${t("측정 필요")} ${typeof bcsDue === "function" ? bcsDue().length : 0}${t("두")}</span></div>
  <div class="chipwrap bm-barns">${B.map(x => `<button type="button" class="chip ${x === b ? "on" : ""}" data-a="bmBarn" data-v="${esc(x)}">${esc(t(x))}</button>`).join("")}</div>${bmFloat(b, "bcs")}` +
    vBarnList(b, "bcs")
  );
}
function bcsSheet(b, sid) {
  const o = barnOcc(b).occ[sid];
  if (!o) return;
  const s = o.s,
    w = bcsWhen(s),
    i = statusOf(s);
  $("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sh-hd"><h2>${esc(t(b))} ${sid} · ${s.id} BCS</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd"><div class="sow-meta">${esc(i.label)} · ${esc(i.sub || "")} · ${t("측정 시점")}: <b>${t(w)}</b></div>
  <div class="bcs-pick">${["1", "1.5", "2", "2.5", "3", "3.5", "4", "4.5", "5"].map(v => `<button type="button" class="bcs-b b${v.replace(".", "_")}" data-a="bcsSave" data-v="${esc(b)}|${sid}|${v}">${v}</button>`).join("")}</div><div class="note">${t("2 이하 마름 · 3 적정 · 4 이상 살찜")}</div></div></div></div>`;
}
// 돈사 한 곳의 배치도(칸 목록 + 색 설명) — 배치도 탭과 PC 모돈 화면이 함께 씀
function bmRoom(b) {
  const L = barnLayout(b),
    { S, occ, over } = barnOcc(b),
    n = Object.keys(occ).length,
    W = S.filter(x => !occ[x.id] && wpCnt(b, x.id)), // 이유자돈 모아 둔 칸(62c)
    auto = Object.values(occ).some(o => o.auto);
  let h = "";
  if (ui.moving)
    h += `<div class="banner warn-b"><b>${t("옮기기")} ${esc(ui.moving)}</b><span>${t(isPC() ? "옮길 칸을 누르세요 (다른 돈사는 왼쪽에서 바꾼 뒤)" : "옮길 칸을 누르세요 (다른 돈사는 위 칩으로 바꾼 뒤)")} · <button type="button" class="sbtn" data-a="bmCancel">${t("취소")}</button></span></div>`;
  h += `${bmFloat(b)}<div class="bm-head bl-room"><span>${n}${t("두")} / ${S.length}${t("칸")} · ${W.length ? `${t("이유자돈")} ${W.reduce((a, x) => a + wpCnt(b, x.id), 0)}${t("두")} · ` : ""}${t("빈 칸")} ${S.length - n - W.length}${over ? ` · <b class="dv-bad">${t("칸 부족")} ${over}${t("두")}</b>` : ""}${!L.sure ? ` · <b class="dv-warn">${t("가배치 (돈사 그림 받기 전)")}</b>` : ""}${auto ? ` · <span class="sow-meta">${t("흐린 칸 = 칸 번호 미지정(자동 배치)")}</span>` : ""}</span></div>`;
  h += vBarnList(b);
  h += `<div class="legend bm-lg">${[
    ["preg", "임신"],
    ["mate", "교배·확정 전"],
    ["heat", "이유 후 발정 대기"],
    ["ret", "재발·공태"],
    ["due", "분만 임박"],
    ["lact", "포유"],
    ["gilt", "후보"],
    ...(b === WP_BARN ? [["wean", "이유자돈"]] : [])
  ]
    .map(([c, l]) => `<span><i class="bm-sw c-${c}"></i>${t(l)}</span>`)
    .join("")}<span>* ${t("수동 조정 급여")}</span></div>`;
  return h;
}
function vBarnMap() {
  const B = [...BM_BARNS(), ...PEN_BARNS()], // 돈군 돈사(42c)도 같은 칩으로
    b = ui.bm && B.includes(ui.bm) ? ui.bm : B[0];
  const h = `<div class="pagehd"><button class="back" type="button" data-a="tab" data-v="${FARM.pens[b] ? "batch" : "sows"}">‹ ${t(FARM.pens[b] ? "돈군" : "모돈")}</button><h2>${t("돈사 배치도")}</h2><button class="act" type="button" data-a="tab" data-v="board" style="margin-left:auto">${t("현황판에서 보기")} ›</button></div>`;
  if (isPC()) return h + pcSowMap(B);
  return (
    h +
    `<div class="chipwrap bm-barns">${B.map(x => {
      const c = barnOcc(x);
      return `<button type="button" class="chip ${x === b ? "on" : ""}" data-a="bmBarn" data-v="${esc(x)}">${esc(t(x))} ${FARM.pens[x] ? pensOf(x).length + t("방") : Object.keys(c.occ).length + "/" + c.S.length}</button>`;
    }).join("")}</div>` +
    (FARM.pens[b] ? vPenMap(b) : bmRoom(b))
  );
}
function openStall(b, sid) {
  const { occ } = barnOcc(b),
    o = occ[sid];
  if (ui.moving) {
    const id = ui.moving,
      s = state.sows.find(x => x.id === id);
    if (!s || (!o && !wpOut(b, sid))) return;
    if (o && o.s.id !== id) {
      if (!confirm(`${sid} ${t("칸의")} ${o.s.id}${t("와 자리를 바꿀까요?")}`)) return;
      o.s.stall = s.loc === b ? s.stall : null;
      if (s.loc !== b) o.s.stall = null;
    }
    if (s.loc !== b) {
      if (!confirm(`${id} ${t("모돈을")} ${t(b)}${t("(으)로 변경하시겠습니까?")}`)) return;
      moveSow(id, b);
    }
    s.stall = sid;
    (state.lastIn = state.lastIn || {})[b] = sid;
    ui.moving = null;
    save();
    render();
    toast(`${id} → ${t(b)} ${sid}`);
    return;
  }
  if (!o && wpCnt(b, sid)) return wpOpen(b, sid);
  if (!o) {
    const cand = activeSows()
      .filter(s => !(s.loc === b && s.stall))
      .sort((x, y) => (x.loc === b ? 0 : 1) - (y.loc === b ? 0 : 1) || x.id.localeCompare(y.id));
    ui.stallQ = ui.stallQ || "";
    $("#sheetRoot").innerHTML =
      `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sh-hd"><h2>${esc(t(b))} ${sid} · ${t("빈 칸")}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd"><button class="act pri" type="button" data-a="stallNew" data-v="${esc(b)}|${sid}" style="width:100%;padding:16px;font-size:17px">＋ ${t("이 칸 모돈 입력")}</button>${b === WP_BARN ? `<button class="act" type="button" data-a="wpNew" data-v="${esc(b)}|${sid}" style="width:100%;padding:11px;margin-top:8px">${t("이유자돈 모아 두기")}</button>` : ""}<div class="sec-t">${t("앱에 있는 모돈이면")}</div><div class="note">${t("이 칸에 넣을 모돈을 고르세요. 다른 돈사 모돈이면 위치 이동도 기록됩니다.")}</div><div class="chipwrap">${cand
        .slice(0, 60)
        .map(
          s =>
            `<button type="button" class="chip wrap" data-a="stallPut" data-v="${esc(b)}|${sid}|${s.id}">${s.id}${s.loc !== b ? ` <small>${esc(t(s.loc))}</small>` : ""}</button>`
        )
        .join("")}</div></div></div></div>`;
    return;
  }
  const s = o.s,
    i = statusOf(s),
    g = typeof gestFeed === "function" ? gestFeed(s) : null,
    b2 = lastBCS ? lastBCS(s.id, TODAY) : null;
  $("#sheetRoot").innerHTML =
    `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sh-hd"><h2>${esc(t(b))} ${sid} · ${s.id}</h2><button class="x" type="button" data-a="closeSheet">${t("닫기")}</button></div><div class="sh-bd">
    <div class="sow-top"><b>${esc(sowNextTxt(s, i)[0])}</b><span class="sow-meta">${esc(i.label)}${sowNextTxt(s, i)[0] !== i.sub ? " · " + esc(i.sub || "") : ""} · ${i.gilt ? t("후보") : i.parity + t("산")} · BCS ${b2 ? b2.score : "-"}</span></div>
    ${
      g
        ? `<div class="panel gf-ov"><div class="setrow"><span><b>${t("오늘 급여")}</b> <small class="sow-meta">${esc(g.why.join(" · "))}</small></span><div class="stepper"><button type="button" data-a="gfOv" data-v="${s.id}" data-k="-0.1" aria-label="−">−</button><input type="number" value="${g.kg.toFixed(1)}" readonly aria-label="kg"><button type="button" data-a="gfOv" data-v="${s.id}" data-k="0.1" aria-label="+">+</button></div></div>
      <div class="chipwrap">${["식욕 부진", "마름", "살찜", "기타"].map(r => `<button type="button" class="chip ${(state.gfOv || {})[s.id] && state.gfOv[s.id].why === r ? "on" : ""}" data-a="gfWhy" data-v="${s.id}|${r}">${t(r)}</button>`).join("")}${g.ov ? `<button type="button" class="chip" data-a="gfOvClr" data-v="${s.id}">${t("기준으로")}</button>` : ""}</div>${gfUnit(s.loc, g.kg) ? `<div class="sow-meta">${gfUnit(s.loc, g.kg)}</div>` : ""}</div>`
        : ""
    }
    ${ROOKIE ? "" : `<div class="acts">${sowActs(s.id, i)}</div>`}${litterBox(s.id)}<div class="acts">${ROOKIE || sowHasRec(s.id) || !sowMine(s.id) ? "" : `<button class="act" type="button" data-a="stallNew" data-v="${esc(b)}|${sid}|${s.id}">${t("모돈 정보 입력")}</button>`}<button class="act" type="button" data-a="sowd" data-v="${s.id}">${t("모돈 상세")} ›</button>${sowMine(s.id) ? `<button class="act pri" type="button" data-a="bmMove" data-v="${s.id}">${t("옮기기")}</button>` : ""}</div></div></div></div>`;
}
Object.assign(A, {
  pkBarn: v => {
    ui.pkBarn = v;
    render();
  },
  pickView: v => {
    try {
      localStorage.setItem("farm-pickmap", v);
    } catch (e) {}
    render();
  },
  bcsTap: v => {
    const [b, sid] = v.split("|");
    bcsSheet(b, sid);
  },
  bcsSave: v => {
    const [b, sid, sc] = v.split("|"),
      o = barnOcc(b).occ[sid];
    if (!o) return;
    addRecord("BCS", TODAY, { sow: o.s.id, score: sc, when: bcsWhen(o.s) });
    closeSheet();
    render();
    toast(`${o.s.id} BCS ${sc} ${t("저장했습니다")}`);
  },
  bcsList: () => {
    openInput("BCS");
  },
  bmInfo: v => {
    ui.bmInfo = v;
    render();
  },
  bmFull: v => bmFullSheet(...v.split("|")),
  // 큰 배치도에서 칸을 누름: 닫고, 목록에서 누른 것과 같은 동작
  bmTap: v => {
    const i = v.indexOf(":");
    closeSheet();
    A[v.slice(0, i)](v.slice(i + 1));
  },
  bmPen: v => {
    ui.batchStage = v;
    go("batch");
  },
  stall: v => {
    const [b, sid] = v.split("|");
    openStall(b, sid);
    pcMark(v);
  },
  bmBarn: v => {
    if (isPC()) closeSheet();
    ui.bm = v;
    render();
  },
  bmMove: v => {
    ui.moving = v;
    const s = state.sows.find(x => x.id === v);
    if (s && FARM.layout[s.loc]) ui.bm = s.loc;
    closeSheet();
    tab = "barnmap";
    render();
  },
  bmCancel: () => {
    ui.moving = null;
    render();
  },
  // 칸 → 모돈 추가(61a)의 번호·카드 화면으로 바로 (대표 2027-01-01 ‘칸을 누르면 돼지 정보를 입력’). 저장·뒤로 = 이 배치도로
  stallNew: v => {
    const [b, st, id] = v.split("|");
    closeSheet();
    ui.sa = { step: "no", b, st, no: id || "", map: 1 };
    go("sows");
    if (id) A.saNoOk();
  },
  stallPut: v => {
    const [b, sid, id] = v.split("|"),
      s = state.sows.find(x => x.id === id);
    if (!s) return;
    if (s.loc !== b) {
      if (!confirm(`${id} ${t("모돈을")} ${t(b)}${t("(으)로 변경하시겠습니까?")}`)) return;
      moveSow(id, b);
    }
    s.stall = sid;
    (state.lastIn = state.lastIn || {})[b] = sid;
    save();
    closeSheet();
    render();
  },
  gfOv: (v, el) => {
    const s = state.sows.find(x => x.id === v),
      g = gestFeed(s);
    if (!g) return;
    const O = (state.gfOv = state.gfOv || {}),
      cur = g.kg;
    O[v] = {
      ...(O[v] || {}),
      kg: Math.round(Math.max(1, Math.min(5, cur + Number(el.dataset.k))) * 10) / 10,
      phase: g.phase,
      at: TODAY,
      by: state.user
    };
    save();
    const [b, sid] = [
      s.loc,
      (barnOcc(s.loc).S.find(x => barnOcc(s.loc).occ[x.id] && barnOcc(s.loc).occ[x.id].s.id === v) || {}).id
    ];
    render();
    openStall(b, sid);
  },
  gfWhy: v => {
    const [id, r] = v.split("|"),
      O = (state.gfOv = state.gfOv || {});
    if (!O[id]) {
      const g = gestFeed(state.sows.find(x => x.id === id));
      O[id] = { kg: g.kg, phase: g.phase, at: TODAY, by: state.user };
    }
    O[id].why = r;
    save();
    document.querySelectorAll('[data-a="gfWhy"]').forEach(c => c.classList.toggle("on", c.dataset.v === v));
  },
  gfOvClr: v => {
    if (state.gfOv) delete state.gfOv[v];
    save();
    closeSheet();
    render();
  }
});
