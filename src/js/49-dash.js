/* ================= v0.5 · 현황판 대시보드 (16:9 · 칸 켜기/끄기는 대표 설정) ================= */
// 칸 목록: [키, 이름, 기본 켜짐]. 칸을 더하려면 여기에 한 줄 + DASH_P 에 그리는 함수 하나.
const DASH_LIST = [
  ["sows", "모돈 상태", 1],
  ["feed", "사료 잔량", 1],
  ["vaxs", "백신 재고", 1],
  ["am", "아침 점검", 1],
  ["dead", "폐사 추이", 1],
  ["breed", "이번 주 번식", 1],
  ["regu", "동기화 그룹 (레규)", 1],
  ["flow", "돈군 흐름", 1],
  ["week2", "이번 주 · 다음 주", 1],
  ["parity", "산차 구성", 1],
  ["fcr", "사료효율 (FCR)", 1],
  ["barnmap", "돈사 배치도", 1],
  ["barn", "돈사 현황표", 0],
  ["todo", "오늘 할 일", 1],
  ["memo", "회의 메모", 1],
  ["kpi", "지난달 성적", 0],
  ["npd", "NPD 비생산일수", 0]
];
const DASH_SIDE = ["todo", "memo"],
  DASH_STRIP = ["kpi"]; // 오른쪽 열 · 맨 아래 띠
const DASH_GOAL0 = FARM.weekGoal || { 교배: 5, 분만: 4, 이유: 4, 임신확인: 5 }; // 주간 목표 기본값 (주 4복 기준 · 시연 농장은 06) (주 4복 기준)
function dashCfg() {
  const d = (state.dash = state.dash || {});
  if (!d.v2) {
    d.v2 = 1;
    d.order = DASH_LIST.map(x => x[0]);
    d.on = Object.fromEntries(DASH_LIST.map(x => [x[0], !!x[2]]));
  }
  d.order = d.order || DASH_LIST.map(x => x[0]);
  DASH_LIST.forEach((x, i) => {
    if (!d.order.includes(x[0])) {
      const p = i ? d.order.indexOf(DASH_LIST[i - 1][0]) : -1;
      d.order.splice(p + 1, 0, x[0]);
    }
  }); // 새 항목은 목록의 앞 항목 바로 뒤에
  d.on = d.on || {};
  DASH_LIST.forEach(x => {
    if (!(x[0] in d.on)) d.on[x[0]] = !!x[2];
  });
  d.goal = { ...DASH_GOAL0, ...(d.goal || {}) };
  return d;
}
const DCOL = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#9085e9"].map((c, i) => `var(--dc${i},${c})`); // 검증한 색 순서 (어두운 배경)
const DST = { good: "var(--dgood,#0ca30c)", warn: "var(--dwarn,#fab219)", crit: "var(--dcrit,#d03b3b)" }; // PC 창에서는 86 css 가 비담 색으로 바꿈

// 날씨 그림 (임시 · 그림 파일이 오면 ICON_IMG["날씨-맑음"] 등으로 바꿔 끼움)
function wxPic(code) {
  const k =
    code === 0
      ? "맑음"
      : code <= 2
        ? "구름조금"
        : code === 3
          ? "흐림"
          : code <= 48
            ? "안개"
            : code <= 67
              ? "비"
              : code <= 77
                ? "눈"
                : code <= 82
                  ? "소나기"
                  : code <= 86
                    ? "눈"
                    : "천둥";
  if (ICON_IMG["날씨-" + k]) return `<img src="${ICON_IMG["날씨-" + k]}" alt="${t(k)}">`;
  const O = 'stroke="#6b4a2b" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
  const sun = (x, y, r) =>
    `<g ${O}><path stroke="#e8a92c" d="M${x} ${y - r - 7}v4M${x} ${y + r + 3}v4M${x - r - 7} ${y}h4M${x + r + 3} ${y}h4M${x - r - 3} ${y - r - 3}l3 3M${x + r} ${y + r}l3 3M${x - r - 3} ${y + r + 3}l3-3M${x + r + 3} ${y - r - 3}l-3 3"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd25e"/></g>`;
  const cloud = (dx, dy, f = "#fff", k2 = 1) =>
    `<path transform="translate(${dx} ${dy}) scale(${k2})" ${O} fill="${f}" d="M14 44a10 10 0 0 1 2-19.8 13 13 0 0 1 24.6 3.4A8.2 8.2 0 0 1 40 44z"/>`;
  const drops = c => `<g ${O} stroke="${c}"><path d="M22 50l-2 6M31 50l-2 6M40 50l-2 6"/></g>`;
  const P = {
    맑음: sun(32, 32, 13),
    구름조금: sun(24, 22, 10) + cloud(8, 6),
    흐림: cloud(-2, -4, "#e3e8ee", 0.85) + cloud(10, 6),
    비: cloud(4, 0) + drops("#4a90d9"),
    소나기: sun(46, 16, 8) + cloud(2, 2) + drops("#4a90d9"),
    눈:
      cloud(4, 0) +
      `<g fill="#fff" ${O} stroke-width="1.6"><circle cx="22" cy="54" r="3"/><circle cx="32" cy="57" r="3"/><circle cx="42" cy="54" r="3"/></g>`,
    천둥: cloud(4, 0, "#d9dee5") + `<path ${O} fill="#ffd25e" d="M32 42l-6 10h6l-3 9 10-13h-6l3-6z"/>`,
    안개: `<g ${O} stroke="#9DB0A5" stroke-width="3"><path d="M12 24h40M8 34h44M14 44h36"/></g>`
  };
  return `<svg viewBox="0 0 64 64" aria-label="${t(k)}">${P[k]}</svg>`;
}

// ---- 칸 그리기 ----
const dWeek = () => weekStart(TODAY);
const DASH_P = {
  sows: () => {
    const c = statusCounts(),
      L = [
        ["임신", "임신"],
        ["확인전", "확정 전"],
        ["포유", "포유"],
        ["발정대기", "발정 대기"],
        ["재발공태", "재발·공태"],
        ["분만임박", "분만 임박"]
      ].map(([k, l], i) => ({ k, l, n: c[k] || 0, c: DCOL[i] })),
      tot = L.reduce((s, x) => s + x.n, 0) || 1,
      C = 2 * Math.PI * 46;
    let off = 0;
    const arcs = L.filter(x => x.n)
      .map(x => {
        const len = (x.n / tot) * C,
          a = `<circle cx="60" cy="60" r="46" stroke="${x.c}" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}"><title>${t(x.l)} ${x.n}</title></circle>`;
        off += len;
        return a;
      })
      .join("");
    return [
      `${t("모돈 상태")}`,
      `${activeSows().length}${t("두")}`,
      `<div class="d-donut"><svg viewBox="0 0 120 120"><g transform="rotate(-90 60 60)" fill="none" stroke-width="20">${arcs}</g><text x="60" y="62" text-anchor="middle" class="d-big">${activeSows().length}</text><text x="60" y="78" text-anchor="middle" class="d-mu">${t("두")}</text></svg><div class="d-legend">${L.map(x => `<button type="button" data-a="dashSow" data-v="${x.k}"><i style="background:${x.c}"></i>${t(x.l)}<b>${x.n}</b></button>`).join("")}</div></div>`
    ];
  },
  breed: () => {
    const w = dWeek(),
      G = dashCfg().goal,
      R = k => state.records.filter(r => r.type === k && r.workDate >= w && r.workDate <= TODAY);
    const rows = [
      ["교배", R("교배").filter(r => r.data.round === "1차").length, DCOL[0]],
      ["분만", R("분만").length, DCOL[2]],
      ["이유", R("이유").length, DCOL[3]],
      ["임신확인", R("임신확인").filter(r => r.data.result === "임신").length, DCOL[5]]
    ];
    return [
      t("이번 주 번식"),
      t("목표 대비 · 흰 선 = 목표"),
      `<div class="d-bars">${rows
        .map(([k, n, c]) => {
          const g = G[k] || 1,
            mx = Math.max(g, n);
          return `<div class="d-bar"><span>${t(LABEL[k] || k)}</span><div class="d-track"><div class="d-fill" style="width:${(n / mx) * 100}%;background:${c}"></div><div class="d-tick" style="left:calc(${(g / mx) * 100}% - 3px)"></div></div><span class="d-v"><b>${n}</b> / ${g}</span></div>`;
        })
        .join("")}</div>`
    ];
  },
  barnmap: () => {
    const B = BM_BARNS();
    return [
      t("돈사 배치도"),
      `${t("눌러서 보기")}`,
      `<div class="d-bm d-bm-btns">${B.map(b => {
        const c = barnOcc(b);
        return `<button type="button" class="d-bmb" data-a="dashBm" data-v="${esc(b)}">🗺 <b>${esc(t(b))}</b> <small>${Object.keys(c.occ).length}/${c.S.length}</small></button>`;
      }).join("")}</div>`
    ];
  },
  fcr: () => {
    const t2 = TODAY,
      F = farmFCR(addDays(t2, -89), t2),
      B = batchFCR()
        .filter(x => x.fcr)
        .slice(0, 3),
      g = sGoal(),
      c = v => (v <= g.fcr ? DCOL[2] : v <= g.fcr * 1.08 ? DCOL[3] : "#ff6b6b");
    return [
      t("사료효율 (FCR)"),
      `${t("최근 90일")} · ${t("목표")} ${g.fcr}`,
      `<div class="d-hero"><b style="color:${F ? c(F.fcr) : "var(--mu)"}">${F ? F.fcr.toFixed(2) : "—"}</b><span>${t("농장 전체")}</span></div><div class="d-bars">${B.map(x => `<div class="d-bar"><span>${esc(bName(x.k).replace(" 돈군", ""))}</span><div class="d-track"><div class="d-fill" style="width:${Math.min(100, (x.fcr / 4) * 100)}%;background:${x.fcr <= g.fcrB ? DCOL[2] : DCOL[3]}"></div></div><span class="d-v"><b>${x.fcr.toFixed(2)}</b></span></div>`).join("")}</div>`
    ];
  },
  npd: () => {
    const f = addDays(TODAY, -89),
      S = npdStat(f, TODAY),
      C = npdStat(addDays(f, -90), addDays(f, -1)),
      g = sGoal().npd;
    if (!S) return [t("NPD 비생산일수"), t("최근 90일"), `<div class="empty">-</div>`];
    const d = C ? S.npd - C.npd : null,
      col = S.npd <= g ? DCOL[2] : S.npd <= g * 1.25 ? DCOL[3] : "#ff6b6b";
    return [
      t("NPD 비생산일수"),
      `${t("최근 90일 · 연환산")} · ${t("목표")} ${g}${t("일")}`,
      `<div class="d-hero"><b style="color:${col}">${S.npd.toFixed(1)}<small>${t("일")}</small></b>${okv(d) ? `<span style="color:${d <= 0 ? DCOL[2] : "#ff6b6b"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} <small>${t("직전 90일 대비")}</small></span>` : ""}</div><div class="d-bars">${NPD_R.map(
        ([k, l], i) => {
          const v = (S.R[k] / S.sd) * 365;
          return `<div class="d-bar"><span>${t(l)}</span><div class="d-track"><div class="d-fill" style="width:${Math.min(100, (v / (S.npd || 1)) * 100)}%;background:${[DCOL[0], "#ff6b6b", DCOL[3]][i]}"></div></div><span class="d-v"><b>${v.toFixed(1)}</b>${t("일")}</span></div>`;
        }
      ).join("")}</div>`
    ];
  },
  parity: () => {
    const D = parityDist(),
      G = parGoal(),
      mx = Math.max(1, ...PAR_B.map(b => D.c[b].length)),
      gc = { young: DCOL[0], core: DCOL[2], old: DCOL[3] };
    return [
      t("산차 구성"),
      `${D.tot}${t("두")} · ${["young", "core", "old"].map(k => `${Math.round((D.g[k] / D.tot) * 100)}/${G[k]}%`).join(" · ")}`,
      `<div class="d-cols">${PAR_B.map(b => {
        const n = D.c[b].length;
        return `<div class="d-col"><b>${n}</b><div class="d-c" style="height:${Math.max(n ? 3 : 0, (n / mx) * 100)}%;background:${gc[parGrp(b)]}"></div><span>${b === "후보" ? t("후보") : b}</span></div>`;
      }).join("")}</div>`
    ];
  },
  dead: () => {
    const w = dWeek(),
      W = [3, 2, 1, 0].map(i => {
        const a = addDays(w, -7 * i),
          b = addDays(a, 6);
        return {
          k: isoWeek(a).w,
          now: i === 0,
          n: recsOf("폐사")
            .filter(r => r.workDate >= a && r.workDate <= b)
            .reduce((s, r) => s + r.data.n, 0)
        };
      }),
      mx = Math.max(1, ...W.map(x => x.n));
    return [
      t("폐사 추이"),
      t("최근 4주 · 두"),
      `<div class="d-cols">${W.map(x => `<div class="d-col ${x.now ? "now" : ""}"><b>${x.n}</b><div class="d-c" style="height:${Math.max(2, (x.n / mx) * 100)}%" title="W${x.k} ${x.n}"></div><span>W${x.k}${x.now ? " " + t("진행") : ""}</span></div>`).join("")}</div>`
    ];
  },
  flow: () => {
    const L2 = liveBatches(),
      S = state.cfg.stage.map(([n], i) => {
        const inS = L2.filter(b => stagePlan(bAge(b)) === n);
        return {
          n,
          g: inS.length,
          h: inS.reduce((s, b) => s + bHeads(b, bAge(b)), 0),
          c: DCOL[[2, 0, 5, 3, 1][i] || 0]
        };
      }),
      tot = S.reduce((s, x) => s + x.h, 0) || 1;
    return [
      t("돈군 흐름"),
      t("돈사별 두수"),
      `<div class="d-flow">${S.map(x => `<div style="flex:${Math.max(x.h, tot * 0.06)};background:${x.h ? x.c : "#3a4640"}" title="${t(x.n)} ${x.h}">${x.h.toLocaleString()}</div>`).join("")}</div><div class="d-flowlab">${S.map(x => `<div style="flex:${Math.max(x.h, tot * 0.06)}">${t(x.n)}<br><small>${x.g}${t("군")}</small></div>`).join("")}</div>`
    ];
  },
  feed: () => {
    const T = feedTable(),
      R = T.filter(x => x.use > 0 && x.days !== null && !x.bin).sort((a, b) => a.days - b.days),
      mx = Math.max(14, ...R.map(x => x.days)),
      o = FARM.feed.orderDays;
    const bins = `<div class="d-bins">${FARM.feed.bins
      .map((b, i) => {
        const x = T.find(r => r.f === b.feed) || {},
          c = x.days == null ? "#6b7684" : x.days <= 2 ? DST.crit : x.days <= o ? DST.warn : DST.good,
          [lL, lR] = binLevels(b, Math.min(x.kg || 0, b.cap)),
          P = binPx(b);
        return `<button type="button" class="d-bin" data-a="dashBin" data-v="${i}"><svg viewBox="0 ${P.B - 238} 120 242" aria-hidden="true">${binSvg(b, "d" + i, lL, lR, c, 0, "var(--fg)", "var(--tr)")}</svg><b>${esc(tn(b.short || b.name.replace(" 빈", "")))}</b><span>${x.kg == null ? "—" : (Math.min(x.kg, b.cap) / 1000).toFixed(1) + "t"}</span><em style="color:${c}">${x.days == null ? t("기록 필요") : x.days + t("일")}${x.days != null && x.days <= o ? " ⚠" : ""}</em></button>`;
      })
      .join("")}</div>`;
    return [
      t("사료 잔량"),
      `${o}${t("일")} ${t("이하 주문")}`,
      bins +
        `<div class="d-bars">${R.slice(0, 4)
          .map(x => {
            const c = x.days <= 2 ? DST.crit : x.days <= o ? DST.warn : DST.good;
            return `<button type="button" class="d-bar" data-a="dashFeed" data-v="${esc(x.f)}"><span>${esc(tn(x.f))}</span><div class="d-track"><div class="d-fill" style="width:${Math.min(100, (x.days / mx) * 100)}%;background:${c}"></div></div><span class="d-v"><b>${x.days}${t("일")}</b>${x.days <= o ? " ⚠" : ""}</span></button>`;
          })
          .join("")}</div>`
    ];
  },
  vaxs: () => {
    const G = vxGroups();
    return [
      t("백신 재고"),
      vxCountDue().length ? t("이번 달 실사 전") : t("이번 달 실사 완료"),
      `<div class="d-vx">${G.map(g => `<button type="button" data-a="dashGo" data-v="vaxs"><span>${esc(t(g.g))}</span><b${g.sev ? ` style="color:${g.sev === "bad" ? DST.crit : DST.warn}"` : ""}>${g.btl}${t("병")}</b><small>${g.head.toLocaleString()}${t("두분")}</small></button>`).join("")}</div>`
    ];
  },
  am: () => {
    const D = amDay(TODAY),
      P = amProg();
    return [
      t("아침 점검"),
      `${P.done}/${P.all} · ${FARM.morning.due}${t("까지")}`,
      `<div class="d-am">${FARM.morning.route
        .map(r => {
          const x = D[r.barn],
            iss = x ? amIssues(r, x) : [];
          return `<button type="button" data-a="dashAm" data-v="${esc(r.barn)}" class="${!x ? "no" : iss.length ? "bad" : "ok"}"><b>${esc(t(r.barn))}</b>${!x ? t("미점검") : `${x.temp !== "" ? x.temp + "℃ " : ""}${iss.length ? "✕ " + esc(iss.join(" · ")) : "✓"}`}</button>`;
        })
        .join("")}</div>`
    ];
  },
  barn: () => {
    const L2 = liveBatches(),
      sl = {};
    activeSows().forEach(s => (sl[s.loc] = (sl[s.loc] || 0) + 1));
    const rows = [
      ...SOW_LOCS.filter(x => x !== "분만사").map(x => [x, sl[x] || 0, "–", "–"]),
      ...state.cfg.stage.map(([n], i) => {
        const inS = L2.filter(b => stagePlan(bAge(b)) === n);
        return [
          n,
          i === 0 ? sl["분만사"] || 0 : "–",
          inS.length,
          inS.reduce((s, b) => s + bHeads(b, bAge(b)), 0).toLocaleString()
        ];
      })
    ];
    return [
      t("돈사 현황"),
      "",
      `<table class="d-tbl"><thead><tr><th></th><th>${t("모돈")}</th><th>${t("돈군")}</th><th>${t("두수")}</th></tr></thead><tbody>${rows.map(r => `<tr><td>${t(r[0])}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join("")}</tbody></table>`
    ];
  },
  todo: () => {
    const D = boardDate();
    REF = D;
    const g = buildTodos().filter(x => !["pending"].includes(x.k));
    REF = TODAY;
    g.splice(0, g.length, ...sortTodos(g));
    const left = g.reduce((s, x) => s + (typeof bLeft === "function" ? bLeft(x) : leftOf(x)), 0); // 일 묶음 수
    return [
      t(D === TODAY ? "오늘 할 일" : "내일 할 일"),
      `${t("남은")} ${left}`,
      `<div class="d-todo">${
        g
          .map(x => {
            const who = assignOf(D, x.k);
            return `<button type="button" data-a="todo" data-v="${x.k}"><i style="background:${x.sev === "bad" ? DST.crit : x.sev === "warn" ? DST.warn : "#6BB892"}"></i><span>${esc(t(x.t).replace(/ \(.*\)/, ""))}<small>${who ? t("담당") + " " + esc(pName(who)) + " · " : ""}${esc(x.items.map(itemShort).slice(0, 3).join(" · "))}</small></span><b>${x.items.length}</b></button>`;
          })
          .join("") || `<div class="d-mu">${t("오늘 할 일이 없습니다.")}</div>`
      }</div>`
    ];
  },
  kpi: () => {
    const y = +TODAY.slice(0, 4),
      m = +TODAY.slice(5, 7),
      pm = m === 1 ? [y - 1, 12] : [y, m - 1],
      ppm = pm[1] === 1 ? [pm[0] - 1, 12] : [pm[0], pm[1] - 1];
    const A = rangeMetrics(...monthRange(...pm)),
      B = rangeMetrics(...monthRange(...ppm));
    const K = [
      ["frate", "분만율", "%", 0],
      ["live", "복당 실산", "", 1],
      ["wean", "복당 이유", "", 1],
      ["psy", "PSY", "", 1],
      ["msy", "MSY", "", 1]
    ];
    return [
      `${t("지난달 성적")} (${pm[1]}${t("월")})`,
      "",
      `<div class="d-kpis">${K.map(([k, l, u, dp]) => {
        const a = A && A[k],
          b = B && B[k],
          d = a != null && b != null ? a - b : null;
        return `<div><small>${t(l)}</small><b>${fmtV(a, dp)}${u}</b>${d === null ? "" : `<i class="${d >= 0 ? "up" : "dn"}">${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(dp)}${u ? "%p" : ""}</i>`}</div>`;
      }).join("")}</div>`
    ];
  },
  memo: () => {
    const D = boardDate(),
      memo = (state.memo || {})[D] || "";
    return [
      t("회의 메모"),
      `<button type="button" class="d-edit" data-a="memoEdit">${ui.memoEdit ? t("닫기") : t("쓰기")}</button>`,
      ui.memoEdit
        ? `<textarea id="memoEdit" aria-label="${t("회의 메모")}">${esc(memo)}</textarea><button type="button" class="d-edit" data-a="memoSave">${t("저장")}</button>`
        : `<div class="d-memo">${memo ? esc(memo).replace(/\n/g, "<br>") : `<span class="d-mu">${t("메모가 없습니다. ‘쓰기’를 눌러 회의 내용을 남기세요.")}</span>`}</div>`
    ];
  }
};
const DASH_GO = {
  sows: "sows",
  breed: "breed",
  regu: "breed",
  dead: "stats",
  kpi: "stats",
  flow: "batch",
  barn: "batch",
  feed: "drug",
  vaxs: "vaxs",
  am: "morning",
  todo: "todo"
};
const DASH_MIN = { vaxs: () => !vxProds().length }; // 항목별 "지금은 한 줄로 작게" 조건 (예: 84 레규 그룹 없음)
function dashCard(k) {
  if (DASH_MIN[k] && DASH_MIN[k]())
    return `<section class="d-card dk-${k} d-min"><h3><button type="button" class="d-go" data-a="dashGo" data-v="${k}">${t(DASH_LIST.find(x => x[0] === k)[1])} ›</button><small>${t("없음")}</small></h3></section>`;
  const [ti, sub, body] = DASH_P[k]();
  const cd = { dead: "dead", feed: "feed", breed: "week", kpi: "psy", parity: "parity", npd: "npd", fcr: "fcr" }[k];
  return `<section class="d-card dk-${k}${cd ? " cd-go" : ""}"${cd ? ` data-a="chDetail" data-v="${cd}"` : ""}><h3>${DASH_GO[k] ? `<button type="button" class="d-go" data-a="dashGo" data-v="${k}">${ti} ›</button>` : ti}<small>${sub}</small></h3>${body}</section>`;
}
// 아이폰 가로(높이 500px 이하): 한 화면 3칸씩 옆으로 넘김
const dashPhoneL = () => matchMedia("(max-height:500px) and (orientation:landscape)").matches;

function vDash() {
  const d = dashCfg(),
    on = d.order.filter(k => d.on[k] && DASH_P[k]),
    main = on.filter(k => !DASH_SIDE.includes(k) && !DASH_STRIP.includes(k)),
    side = on.filter(k => DASH_SIDE.includes(k)),
    strip = on.filter(k => DASH_STRIP.includes(k));
  const tv = document.body.classList.contains("tv"),
    D = boardDate(),
    tmr = addDays(TODAY, 1),
    now = new Date();
  const cols = main.length <= 2 ? Math.max(1, main.length) : main.length === 4 ? 2 : 3,
    rows = Math.max(1, Math.ceil(main.length / cols));
  wxLoad();
  const wc = WX && WX.current,
    wd = wxDay(D === TODAY ? 0 : 1),
    al = wxAlerts(D === TODAY ? 0 : 1);
  let h = `<div class="dash ${side.length ? "has-side" : ""} ${strip.length ? "has-strip" : ""}" style="--dc:${cols};--dr:${rows}">`;
  h += `<header class="d-top"><div class="d-brand">${esc(FARM.name)} · ${t(D === TODAY ? "오늘" : "내일")}<small>${kDate(D)} · W${isoWeek(D).w}</small></div><div class="d-warns">${al.replace(/bd-al wx/g, "d-warn")}</div>`;
  h += wc
    ? `<div class="d-wx">${wxPic(D === TODAY ? wc.weather_code : wd.code)}<b>${D === TODAY ? Math.round(wc.temperature_2m) + "℃" : ""}</b><span>${t(FARM.place)} · ${t(WXC(D === TODAY ? wc.weather_code : wd.code))}<br>${wd.min} ~ ${wd.max}℃ · ${t("바람")} ${Math.round((D === TODAY ? wc.wind_speed_10m : wd.wind) / 3.6)}m/s</span></div>`
    : `<div class="d-wx"><span>${t(FARM.place)} · ${t("날씨 불러오는 중")}</span></div>`;
  h += `<div class="d-right"><div class="d-clock">${pad(now.getHours())}:${pad(now.getMinutes())}</div><div class="d-ctl"><button type="button" class="${D === TODAY ? "on" : ""}" data-a="bDay" data-v="today">${t("오늘")}</button><button type="button" class="${D === tmr ? "on" : ""}" data-a="bDay" data-v="tmr">${t("내일")}</button><button type="button" data-a="tvMode">${tv ? t("TV 끄기") : t("TV 전체 화면")}</button></div></div></header>`;
  if (dashPhoneL()) {
    const all = [...side.filter(k => k === "todo"), ...main, ...strip, ...side.filter(k => k !== "todo")],
      pg = Math.ceil(all.length / 8);
    h += `<div class="d-swipe" id="dSwipe">${all.map(dashCard).join("")}</div><div class="d-dots">${Array.from({ length: pg }, (_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>`;
  } else {
    h += `<div class="d-main">${main.map(dashCard).join("")}</div>`;
    if (side.length) h += `<div class="d-side">${side.map(dashCard).join("")}</div>`;
    if (strip.length) h += `<div class="d-strip">${strip.map(dashCard).join("")}</div>`;
  }
  h += `</div>`;
  if (!tv && can("admin"))
    h += `<div class="note" style="margin-top:10px">${t("보이는 칸은 설정 › 현황판 항목에서 바꿀 수 있습니다.")}</div>`;
  return h;
}

// 주간 번식 목표 + 성적 목표 (현황판 항목 설정 · 설정 › 초기 입력 '목표' 단계에서 함께 씀)
function dashGoalSet() {
  const d = dashCfg();
  let h = `<div class="sec-t">${t("이번 주 번식 목표")} <span>${t("주 4복 기준 기본값")}</span></div><div class="panel">`;
  h += Object.keys(DASH_GOAL0)
    .map(
      k =>
        `<div class="setrow"><span>${t(LABEL[k] || k)}</span><div class="stepper"><button type="button" data-a="dashGoal" data-v="${k}" data-k="-1" aria-label="줄이기">−</button><input type="number" value="${d.goal[k]}" readonly aria-label="${t(LABEL[k] || k)}"><button type="button" data-a="dashGoal" data-v="${k}" data-k="1" aria-label="늘리기">+</button></div></div>`
    )
    .join("");
  const SG = sGoal();
  h += `</div><div class="sec-t">${t("성적 목표")} <span>${t("성적 그래프의 점선")}</span></div><div class="panel">${[
    ["psy", "PSY"],
    ["msy", "MSY"],
    ["npd", "NPD"],
    ["fcr", "FCR"],
    ["fcrB", "FCR (돈군)"]
  ]
    .map(
      ([k, l]) =>
        `<div class="setrow"><span>${l}</span><div class="stepper"><button type="button" data-a="sgoal" data-v="${k}" data-k="${k === "npd" ? -1 : k.startsWith("fcr") ? -0.05 : -0.5}" aria-label="줄이기">−</button><input type="number" value="${SG[k]}" readonly aria-label="${l}"><button type="button" data-a="sgoal" data-v="${k}" data-k="${k === "npd" ? 1 : k.startsWith("fcr") ? 0.05 : 0.5}" aria-label="늘리기">+</button></div></div>`
    )
    .join("")}`;
  return h + `</div>`;
}
// ---- 대표 설정: 칸 켜기/끄기 · 순서 · 주간 목표 ----
function vDashSet() {
  const d = dashCfg(),
    nm = Object.fromEntries(DASH_LIST.map(x => [x[0], x[1]]));
  let h = `<div class="pagehd"><h2>${t("현황판 항목")}</h2></div><div class="note">${t("켜진 칸만 현황판에 나옵니다. TV에서는 켜진 칸 개수에 맞춰 한 화면에 자동 배치됩니다. ‘오늘 할 일·회의 메모’는 오른쪽 열, ‘지난달 성적’은 맨 아래 띠에 놓입니다.")}</div><div class="panel">`;
  h += d.order
    .map(
      (k, i) =>
        `<div class="setrow"><span><b>${t(nm[k] || k)}</b></span><span class="row2" style="gap:6px;flex:none"><button class="sbtn" type="button" data-a="dashMove" data-v="${k}" data-k="-1" ${i === 0 ? "disabled" : ""} aria-label="위로">▲</button><button class="sbtn" type="button" data-a="dashMove" data-v="${k}" data-k="1" ${i === d.order.length - 1 ? "disabled" : ""} aria-label="아래로">▼</button><button class="act ${d.on[k] ? "pri" : ""}" type="button" data-a="dashTog" data-v="${k}">${d.on[k] ? t("켜짐") : t("꺼짐")}</button></span></div>`
    )
    .join("");
  h += `</div>` + dashGoalSet();
  return (
    h +
    parGoalSet() +
    cullRuleSet() +
    closeBySet() +
    `<div class="acts"><button class="act" type="button" data-a="tab" data-v="board">${t("현황판 보기")} ›</button></div>`
  );
}
Object.assign(A, {
  dashGo: v => {
    if (v === "memo") return A.memoEdit();
    dashLeave();
    if (v === "feed") ui.drugCat = "사료";
    go(DASH_GO[v] || "home");
  },
  dashSow: v => {
    dashLeave();
    ui.soView = "list";
    ui.sf = v;
    go("sows");
  },
  dashAm: v => {
    dashLeave();
    go("morning");
    A.amOpen(v);
  },
  dashFeed: () => {
    dashLeave();
    openInput("사료");
  },
  dashBm: v => {
    dashLeave();
    ui.bm = v;
    go("barnmap");
  },
  dashBin: v => {
    dashLeave();
    ui.drugCat = "사료";
    go("drug");
    setTimeout(() => openBin(+v), 50);
  },
  dashTog: v => {
    const d = dashCfg();
    d.on[v] = !d.on[v];
    save();
    render();
  },
  dashMove: (v, el) => {
    const d = dashCfg(),
      i = d.order.indexOf(v),
      j = i + Number(el.dataset.k);
    if (j < 0 || j >= d.order.length) return;
    [d.order[i], d.order[j]] = [d.order[j], d.order[i]];
    save();
    render();
  },
  sgoal: (v, el) => {
    const g = (state.sgoal = state.sgoal || {});
    g[v] = Math.max(0, Math.round((sGoal()[v] + Number(el.dataset.k)) * 100) / 100); // 0.05 씩 더하면 2.9000000000000004 처럼 보이던 것
    save();
    render();
  },
  dashGoal: (v, el) => {
    const d = dashCfg();
    d.goal[v] = Math.max(0, d.goal[v] + Number(el.dataset.k));
    save();
    render();
  }
});
// 현황판에서 다른 화면으로 갈 때 TV 모드 끄기
function dashLeave() {
  if (!document.body.classList.contains("tv")) return;
  ui.tvBack = tab; // TV 에서 카드를 눌러 나가면 구석에 ‘📺 TV로 돌아가기’(82) — 예전엔 82 가 이 함수를 덮어씀
  document.body.classList.remove("tv");
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch (e) {}
}
// 옆으로 넘길 때 점 표시 · 화면 돌리면 다시 그리기
document.addEventListener(
  "scroll",
  e => {
    const el = e.target;
    if (el && el.id === "dSwipe") {
      const n = Math.round(el.scrollLeft / el.clientWidth);
      document.querySelectorAll(".d-dots i").forEach((d, i) => d.classList.toggle("on", i === n));
    }
  },
  true
);
let dashOr = null;
addEventListener("resize", () => {
  const v = dashPhoneL();
  if (tab === "board" && v !== dashOr) {
    dashOr = v;
    render();
  }
});
