/* ================= v0.3 · 동작 ================= */
function migrateName(k, oldN, newN) {
  const F = LISTFIELDS[k] || [];
  state.records.forEach(r => {
    F.forEach(f => {
      if (r.data && r.data[f] === oldN) r.data[f] = newN;
    });
  });
  if (k === "actions")
    (state.tasks || []).forEach(tk => {
      tk.acts = tk.acts.map(a => (a === oldN ? newN : a));
    });
  if (k === "cull")
    state.sows.forEach(s => {
      if (s.cullPlan && s.cullPlan.reason === oldN) s.cullPlan.reason = newN;
    });
  if (k === "causes" && REC[oldN]) {
    REC[newN] = REC[oldN];
    delete REC[oldN];
  }
  if (k === "actions") Object.keys(REC).forEach(c => (REC[c] = REC[c].map(a => (a === oldN ? newN : a))));
  if (k === "barns" && state.dayDec) {
    Object.keys(state.dayDec).forEach(key => {
      const [d, ...b] = key.split("|");
      if (b.join("|") === oldN) {
        state.dayDec[d + "|" + newN] = state.dayDec[key];
        delete state.dayDec[key];
      }
    });
  }
}
Object.assign(A, {
  loginLang: v => {
    ui.loginLang = v;
    render();
  },
  demoReset: () => {
    if (!confirm(t("시연 농장을 처음 상태로 되돌릴까요?"))) return;
    makeState("farm");
    tab = "home";
    ui.setPage = "main";
    render();
    toast(t("처음 상태로 되돌렸습니다"));
  },
  loginPick: v => {
    if (IS_DEMO) {
      // 시연: PIN 없이 바로
      ME = v;
      try {
        localStorage.setItem(SKEY, ME);
      } catch (e) {}
      tab = "home";
      render();
      return;
    }
    ui.loginId = v;
    ui.pin = "";
    ui.pinErr = false;
    render();
  },
  loginBack: () => {
    ui.loginId = null;
    ui.pin = "";
    ui.pinErr = false;
    render();
  },
  pinKey: v => {
    if (SY.url) return syPinKey(v); // 서버 연결 중이면 서버에서 확인(90)
    const a = state.accounts.find(x => x.id === ui.loginId);
    ui.pinErr = false;
    ui.pin = (ui.pin || "") + v;
    if (ui.pin.length >= a.pin.length) {
      if (ui.pin === a.pin) {
        ME = a.id;
        try {
          localStorage.setItem(SKEY, ME);
        } catch (e) {}
        ui.pin = "";
        ui.loginId = null;
        tab = "home";
        ui.setPage = "main";
        render();
        window.scrollTo(0, 0);
      } else {
        ui.pin = "";
        ui.pinErr = true;
      }
    }
    if (!me()) render();
  },
  pinDel: () => {
    ui.pin = (ui.pin || "").slice(0, -1);
    render();
  },
  logout: () => {
    ME = null;
    try {
      localStorage.removeItem(SKEY);
    } catch (e) {}
    ui.loginLang = null;
    closeSheet();
    document.body.classList.remove("tv");
    render();
    window.scrollTo(0, 0);
  },
  myLang: v => {
    me().lang = v;
    save();
    render();
  },
  // 이름 바꾸기: 대표는 모든 계정(accName), 본인은 자기 계정(myName) — 퇴사자 계정을 새 작업자가 이어받을 때. 지난 기록은 예전 이름 그대로
  accName: v => renameAcc(v),
  myName: () => renameAcc(ME),
  myPin: () => {
    ui.myPin = true;
    render();
  },
  myPinSave: () => {
    const v = ($("#myPin").value || "").trim();
    if (!/^\d{4,6}$/.test(v)) {
      toast("PIN은 숫자 4~6자리입니다");
      return;
    }
    me().pin = v;
    ui.myPin = false;
    save();
    render();
    toast(t("저장했습니다"));
  },
  setPage: v => {
    ui.setPage = v || "main";
    ui.bulk = ui.bulk && v === "bulk" ? ui.bulk : null;
    render();
    window.scrollTo(0, 0);
  },
  goSettings: () => {
    ui.setPage = "main";
    go("settings");
  },
  accOff: () => {
    ui.accOff = !ui.accOff;
    render();
  },
  accRole: v => {
    const a = state.accounts.find(x => x.id === v);
    if (a.id === ME) {
      toast("내 권한은 바꿀 수 없습니다");
      return;
    }
    const o = ["worker", "leader", "admin"];
    a.role = o[(o.indexOf(a.role) + 1) % 3];
    save();
    render();
  },
  accLang: v => {
    const a = state.accounts.find(x => x.id === v),
      o = LANGS.map(l => l[0]);
    a.lang = o[(o.indexOf(a.lang) + 1) % o.length];
    save();
    render();
  },
  accActive: v => {
    const a = state.accounts.find(x => x.id === v);
    a.active = !a.active;
    save();
    render();
  },
  // 계정 삭제: 내 계정·마지막 대표는 못 지움 · 그 사람이 입력한 기록은 그대로 · 서버에도 지움(90 SY.accDel)
  accDel: v => {
    const a = state.accounts.find(x => x.id === v);
    if (!a || a.id === ME) return;
    if (a.role === "admin" && state.accounts.filter(x => x.role === "admin").length < 2)
      return toast(t("마지막 대표 계정은 지울 수 없습니다"));
    if (!confirm(`${a.name} — ${t("계정을 지울까요? 이 사람이 입력한 기록은 그대로 남습니다.")}`)) return;
    state.accounts = state.accounts.filter(x => x.id !== v);
    if (typeof SY !== "undefined" && SY.url) {
      SY.accDel = [...(SY.accDel || []), v];
      SY.accDirty = true;
      sySave();
    }
    save();
    render();
    toast(t("계정을 지웠습니다"));
  },
  naOpen: () => {
    ui.newAcc = { role: "worker", lang: "vi" };
    render();
  },
  naRole: v => {
    ui.newAcc.name = $("#naName").value;
    ui.newAcc.pin = $("#naPin").value;
    ui.newAcc.role = v;
    render();
  },
  naLang: v => {
    ui.newAcc.name = $("#naName").value;
    ui.newAcc.pin = $("#naPin").value;
    ui.newAcc.lang = v;
    render();
  },
  naCancel: () => {
    ui.newAcc = null;
    render();
  },
  naSave: () => {
    const name = $("#naName").value.trim(),
      pin = $("#naPin").value.trim();
    if (!name) {
      toast("이름을 입력하세요");
      return;
    }
    if (!/^\d{4,6}$/.test(pin)) {
      toast("PIN은 숫자 4~6자리입니다");
      return;
    }
    if (state.accounts.some(a => a.name === name)) {
      toast("같은 이름이 있습니다");
      return;
    }
    state.accounts.push({ id: "a" + newId(), name, role: ui.newAcc.role, lang: ui.newAcc.lang, pin, active: true });
    ui.newAcc = null;
    save();
    render();
    toast(`${name} 계정을 추가했습니다`);
  },
  listK: v => {
    ui.listK = v;
    render();
  },
  listHide: (v, el) => {
    const x = state.lists[el.dataset.k][+v];
    x.h = !x.h;
    save();
    render();
  },
  listAdd: v => {
    const n = ($("#listNew").value || "").trim();
    if (!n) return;
    if (state.lists[v].some(x => x.n === n)) {
      toast("이미 있는 이름입니다");
      return;
    }
    state.lists[v].push({ n, h: false });
    save();
    render();
    toast(`${n} 추가`);
  },
  qHide: v => {
    const H = state.labels.hide || (state.labels.hide = {});
    H[v] = !H[v];
    save();
    render();
  },
  cfgDead: (v, el) => {
    const k = el.dataset.k;
    state.cfg[k] = Math.max(1, state.cfg[k] + Number(v));
    save();
    render();
  },
  bkSt: v => {
    bkKeep();
    ui.bulk.st = v;
    ui.bulk.loc = {
      임신: "임신사",
      확인전: "교배사",
      포유: "분만사",
      이유: "교배사",
      재발: "교배사",
      후보: "후보돈사"
    }[v];
    render();
  },
  bkBp: v => {
    bkKeep();
    ui.bulk.bp = Math.max(0, ui.bulk.bp + Number(v));
    render();
  },
  bkLive: v => {
    bkKeep();
    ui.bulk.live = Math.max(0, ui.bulk.live + Number(v));
    render();
  },
  bkLoc: v => {
    bkKeep();
    ui.bulk.loc = v;
    render();
  },
  bkSave: () => {
    bkKeep();
    const B = ui.bulk,
      ids = (B.ids || "")
        .split(/[\s,]+/)
        .map(x => x.trim())
        .filter(Boolean),
      D = B.date || TODAY;
    let ok = [],
      skip = [];
    ids.forEach(id => {
      if (state.sows.some(s => s.id === id)) {
        skip.push(id);
        return;
      }
      const s = { id, baseParity: B.bp, loc: B.loc, breed: "LYD" };
      const add = (type, wd, data) =>
        state.records.push({
          id: newId(),
          type,
          workDate: wd,
          createdAt: new Date().toISOString(),
          user: state.user,
          data: { ...data, sow: id, init: true }
        });
      if (B.st === "임신") {
        add("교배", D, { round: "1차", semen: SEMENS[0] || "듀록 정액" });
        if (diff(D, TODAY) >= 28) add("임신확인", addDays(D, 28), { result: "임신" });
      }
      if (B.st === "확인전") add("교배", D, { round: "1차", semen: SEMENS[0] || "듀록 정액" });
      if (B.st === "포유") {
        s.baseParity = Math.max(0, B.bp - 1);
        add("분만", D, { live: B.live, still: 0, mum: 0 });
      }
      if (B.st === "이유") add("이유", D, { n: 0, days: 0 });
      if (B.st === "재발") {
        add("교배", addDays(D, -21), { round: "1차", semen: SEMENS[0] || "듀록 정액" });
        add("임신확인", D, { result: "재발" });
      }
      if (B.st === "후보") {
        s.gilt = true;
        s.intro = D;
        s.baseParity = 0;
        add("도입", D, { breed: "LYD", age: 180 });
      }
      state.sows.push(s);
      ok.push(id);
    });
    B.res = `${ok.length}두 등록${skip.length ? ` · 이미 있는 번호 ${skip.length}두 건너뜀 (${skip.slice(0, 5).join(", ")}${skip.length > 5 ? " …" : ""})` : ""}`;
    if (ok.length) B.ids = "";
    save();
    render();
  },
  mbAdd: () => {
    const d = $("#mbDate").value,
      n = +$("#mbN").value,
      l = +$("#mbL").value;
    if (!d || !n) {
      toast("날짜와 두수를 입력하세요");
      return;
    }
    const k = batchKey(d);
    state.mbatches = (state.mbatches || []).filter(m => m.k !== k);
    state.mbatches.push({ k, age: bAgeAt(k, TODAY), n, litters: l || 0, at: TODAY });
    save();
    render();
    toast(`${bName(k)} 등록`);
  },
  mbDel: v => {
    state.mbatches = state.mbatches.filter(m => m.k !== v);
    save();
    render();
  },
  bkFile: () => {
    const blob = new Blob([JSON.stringify(state)], { type: "application/json" }),
      a = document.createElement("a"),
      msg = $("#bkMsg");
    a.href = URL.createObjectURL(blob);
    a.download = `${FARM.id || "farm"}-backup-${TODAY}.json`; // 영문 이름(한글 파일 이름을 무시하는 브라우저가 있음)
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    if (msg) msg.textContent = "파일을 저장했습니다. 다운로드 폴더를 확인하세요.";
  },
  bkCopy: () => {
    const txt = JSON.stringify(state),
      msg = $("#bkMsg");
    navigator.clipboard
      .writeText(txt)
      .then(() => {
        msg.textContent = "복사했습니다. 안전한 곳에 붙여 두세요.";
      })
      .catch(() => {
        const o = $("#bkOut");
        o.focus();
        o.select();
        msg.textContent = "내용을 선택해 두었습니다. 직접 복사하세요.";
      });
  },
  restoreAsk: () => {
    ui.restoreTxt = $("#bkIn").value;
    ui.restoreAsk = true;
    render();
    const i = $("#bkIn");
    if (i) i.value = ui.restoreTxt;
  },
  restoreNo: () => {
    ui.restoreAsk = false;
    render();
  },
  restoreOk: () => {
    try {
      const s = JSON.parse(ui.restoreTxt || "");
      if (!s || !s.sows || !s.records) throw 0;
      state = s;
      if (state.v !== 7) upgradeDemo(state);
      syncLists();
      save();
      ui.restoreAsk = false;
      toast("복원했습니다");
      render();
    } catch (e) {
      ui.restoreAsk = false;
      render();
      toast("복원할 수 없는 내용입니다. 백업한 글자 전체를 붙여 넣어 주세요.");
    }
  },
  resetPick: v => {
    ui.resetPick = v || null;
    render();
  },
  realCopy: () => {
    const R = ENV === "test" && realState();
    if (!R) return render();
    const old = state;
    state = { ...R.s, accounts: old.accounts };
    save();
    if (!storageOK) {
      state = old;
      save();
      toast("저장 공간이 모자라 가져오지 못했습니다. 시험용 앱은 그대로입니다.");
      return render();
    }
    location.reload(); // 처음 열 때의 정리(품목 채우기 등)를 그대로 거치게
  },
  resetDo: v => {
    if (syOn() && SY.token) {
      toast(t("서버 연결 중에는 이 휴대폰만 다시 받을 수 있습니다"));
      return;
    } // 서버 연결 중엔 초기화 화면이 '다시 받기'(93)
    const keep = state;
    makeState(v, keep);
    if (!me()) {
      ME = null;
      try {
        localStorage.removeItem(SKEY);
      } catch (e) {}
    }
    ui.resetPick = null;
    ui.setPage = "main";
    tab = me() ? "home" : tab;
    render();
    toast("초기화했습니다");
  },
  judge: v => {
    openInput("폐사", { date: String(v).replace(/^d:/, "") });
  },
  decNone: v => {
    if (String(v).startsWith("day|")) {
      const k = v.slice(4),
        g = recsOf("폐사").filter(r => r.workDate + "|" + r.data.barn === k);
      state.dayDec = state.dayDec || {};
      state.dayDec[k] = {
        decision: "none",
        total: g.reduce((s, r) => s + r.data.n, 0),
        at: new Date().toISOString(),
        user: state.user
      };
    } else {
      const r = state.records.find(x => x.id === v);
      r.data.decision = "none";
    }
    save();
    render();
    toast(t("조치 필요 없음"));
  },
  decNeed: v => {
    let causes;
    if (String(v).startsWith("day|")) {
      const k = v.slice(4);
      causes = [
        ...new Set(
          recsOf("폐사")
            .filter(r => r.workDate + "|" + r.data.barn === k)
            .map(r => r.data.cause)
        )
      ];
    } else {
      causes = [state.records.find(x => x.id === v).data.cause];
    }
    ui.dec = {
      id: v,
      acts: [...new Set(causes.flatMap(c => REC[c] || []))].filter(a => ACTIONS.includes(a)),
      when: "오늘 중",
      who: state.user,
      memo: ""
    };
    render();
  },
  decSave: () => {
    const D = ui.dec;
    if (!D.acts.length) return;
    const due = D.when === "내일" ? addDays(TODAY, 1) : D.when === "모레" ? addDays(TODAY, 2) : TODAY,
      memo = (($("#decMemo") || {}).value || "").trim();
    let title,
      src = null;
    if (String(D.id).startsWith("day|")) {
      const k = D.id.slice(4),
        [d, ...b] = k.split("|"),
        g = recsOf("폐사").filter(r => r.workDate + "|" + r.data.barn === k),
        total = g.reduce((s, r) => s + r.data.n, 0);
      title = `${b.join("|")} 하루 폐사 ${total}두`;
      const tk = {
        id: newId(),
        src: k,
        title,
        acts: D.acts,
        due,
        who: D.who,
        memo,
        createdAt: new Date().toISOString(),
        user: state.user
      };
      state.tasks.push(tk);
      state.dayDec = state.dayDec || {};
      state.dayDec[k] = { decision: tk.id, total, at: tk.createdAt, user: state.user };
    } else {
      const r = state.records.find(x => x.id === D.id);
      title = `${r.data.barn} ${r.data.stage} ${r.data.cause}`;
      const tk = {
        id: newId(),
        src: r.id,
        title,
        acts: D.acts,
        due,
        who: D.who,
        memo,
        createdAt: new Date().toISOString(),
        user: state.user
      };
      state.tasks.push(tk);
      r.data.decision = tk.id;
    }
    ui.dec = null;
    save();
    render();
    toast(`${t("할 일에 추가")} · ${t(D.when)} · ${D.who}`);
  }
});
function bkKeep() {
  const a = $("#bkIds"),
    b = $("#bkDate");
  if (a) ui.bulk.ids = a.value;
  if (b && b.value) ui.bulk.date = b.value;
}
document.addEventListener("change", e => {
  const x = e.target;
  if (x.dataset && x.dataset.list) {
    const k = x.dataset.list,
      i = +x.dataset.i,
      it = state.lists[k][i],
      n = x.value.trim();
    if (!n || n === it.n) {
      x.value = it.n;
      return;
    }
    if (state.lists[k].some(y => y.n === n)) {
      toast("같은 이름이 있습니다");
      x.value = it.n;
      return;
    }
    migrateName(k, it.n, n);
    it.n = n;
    save();
    syncLists();
    toast(`이름을 ‘${n}’(으)로 바꿨습니다. 지난 기록도 바뀌었습니다.`);
  }
  if (x.dataset && x.dataset.lab) {
    const L3 = state.labels[x.dataset.lab];
    const v = x.value.trim();
    if (v) L3[x.dataset.k] = v;
    else delete L3[x.dataset.k];
    save();
    renderTabs();
    toast("이름을 저장했습니다");
  }
});

function peKeep() {
  const a = $("#peIntro"),
    b = $("#peMemo"),
    c = $("#peId");
  if (a) ui.pe.intro = a.value;
  if (b) ui.pe.memo = b.value;
  if (c) ui.pe.id = c.value.trim(); // 현장 카드 머리(생년월일·구입처·초교배 예정일, 81)
  {
    const g = k => {
        const e = $("#" + k);
        return e ? e.value.trim() : undefined;
      },
      b = g("peBirth"),
      c = g("peSrc"),
      f = g("peFm");
    if (b !== undefined) ui.pe.birth = b;
    if (c !== undefined) ui.pe.src = c;
    if (f !== undefined) ui.pe.fm = f;
  }
}
Object.assign(A, {
  tab: v => {
    closeSheet();
    if (v === "settings") ui.setPage = "main";
    go(v);
  },
  peSave: () => {
    if (!can("admin")) return;
    peKeep();
    const s = state.sows.find(x => x.id === ui.sowId),
      nid = ui.pe.id || s.id;
    {
      const set = (k, v) => {
        if (v) s[k] = v;
        else delete s[k];
      };
      set("birth", ui.pe.birth);
      set("src", ui.pe.src);
      set("firstMate", ui.pe.fm);
    } // 현장 카드 머리(81)

    if (nid !== s.id) {
      if (state.sows.some(x => x.id === nid)) {
        toast("이미 있는 번호입니다");
        return;
      }
      state.records.forEach(r => {
        if (r.data && r.data.sow === s.id) r.data.sow = nid;
        if (r.type === "양자" && r.data.to === s.id) r.data.to = nid; // 양자 받은 모돈
        if (r.data && Array.isArray(r.data.sows)) r.data.sows = r.data.sows.map(x => (x === s.id ? nid : x)); // 동기화 그룹
      });
      // 모돈 추가(61a)·초기 등록(83) 카드도 새 번호로 — 안 옮기면 다음 모돈 추가 저장(suApplyAll) 때 옛 번호 모돈이 기록을 다 가지고 다시 생기고, 고친 번호 모돈은 기록이 빔 (밤 점검 2026-12-20)
      const C = state.setup && state.setup.cards;
      if (C && C[s.id]) {
        C[nid] = { ...C[s.id], id: nid };
        delete C[s.id];
      }
      if (state.gfOv && state.gfOv[s.id]) {
        state.gfOv[nid] = state.gfOv[s.id];
        delete state.gfOv[s.id];
      }
      s.id = nid;
      ui.sowId = nid;
    }
    s.breed = ui.pe.breed;
    s.baseParity = ui.pe.bp;
    if (s.baseParity > 0) delete s.gilt; // 분만한 적 있는 모돈 = 후보돈 아님(후보돈으로 등록한 뒤 산차를 고친 경우)
    if (ui.pe.intro) s.intro = ui.pe.intro;
    s.memo = (ui.pe.memo || "").trim();
    ui.pe = null;
    save();
    render();
    toast("기본 정보를 저장했습니다");
  }
});
function renameAcc(id) {
  const a = state.accounts.find(x => x.id === id);
  if (!a || (id !== ME && !can("admin"))) return;
  // 대표 이름은 대표 화면에만 보이는 값(state.bossName) — 계정·기록 이름은 늘 ‘대표’라 직원에게는 ‘대표’로 보임 (대표 2027-01-01)
  if (a.role === "admin") {
    const b = prompt(t("대표님 화면에만 보이는 이름"), state.bossName || "");
    if (b === null) return;
    state.bossName = b.trim().slice(0, 20);
    save();
    return render();
  }
  const v = prompt(`${a.name} — ${t("새 이름")}`, a.name);
  if (v === null) return;
  const n = v.trim().slice(0, 20);
  if (!n || n === a.name) return;
  if (state.accounts.some(x => x.id !== id && x.name === n)) return toast(t("같은 이름의 계정이 있습니다"));
  (state.accWas = state.accWas || {})[id] = [...new Set([...(state.accWas[id] || []), a.name])]; // 옛 이름으로 남은 기록도 자기 것으로(52 mineR)
  a.name = n;
  syncLists();
  save();
  render();
  toast(t("이름을 바꿨습니다"));
}

// 백업 파일 불러오기: 고른 파일 내용을 복원 칸에 넣음(복원은 ‘복원’ 버튼으로 한 번 더 확인)
document.addEventListener("change", e => {
  const x = e.target;
  if (!x || x.id !== "bkFileIn" || !x.files || !x.files[0]) return;
  const f = x.files[0],
    rd = new FileReader();
  rd.onload = () => {
    const box = $("#bkIn"),
      msg = $("#bkMsg");
    if (box) box.value = String(rd.result || "");
    if (msg) msg.textContent = `${f.name} 를 불러왔습니다. 아래 ‘복원’을 누르세요.`;
  };
  rd.readAsText(f);
});
