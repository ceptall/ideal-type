/* =========================================================
   이상형 도감 심화 리포트 — 유료(PRO) 레이어
   · 무료 결과 아래 잠금 카드 + 블러 미리보기
   · 잠금 해제 시 취향 축(6개) × 유형 기반 심화 리포트
     - 내 취향의 진짜 이유 (높은 축 / 낮은 축)
     - 관계 성향 심화 (패턴 / 서운함 / 갈등 / 화해 / 오래 가는 법)
     - 첫 3개월 로드맵
     - 맞춤 데이트 코스 2개 (동선 · 예산 · 비 오는 날 대안)
     - 잘 맞는 이상형 TOP 3 / 주의 TOP 3
     - 이번 주 연애 루틴
   · PayPal Checkout (JavaScript SDK) $2.99 · 결제 즉시 30일 이용권
   ========================================================= */
(function (window, document) {
  "use strict";

  const tr = (x) => (window.I18N ? window.I18N.t(x) : x);
  const trf = (x, v) => (window.I18N ? window.I18N.f(x, v) : x);
  const LC = (v) => (window.I18N ? window.I18N.L(v) : v);
  const koMode = () => !window.I18N || window.I18N.lang() === "ko";

  const CONFIG = Object.assign(
    {
      // PayPal Live — Client ID는 공개 값입니다. Secret key는 절대 프론트엔드에 넣지 않습니다.
      clientId: "",
      currency: "USD",
      intent: "capture",
      amount: "2.99",
      priceText: "$2.99",
      // 기간제 이용권 — 결제 완료 시점부터 accessDays일
      accessDays: 30,
      priceNote: "30일 올패스 · MBTI·이상형 도감·타로&사주 3개 앱",
      productName: "이상형 심화 리포트",
      // PayPal 결제창에 표시되는 상품 설명
      itemDesc: "ceptall Ideal Type Deep Report",
      sdkUrl: "",
      storageKey: "ceptall_pro_purchase_v1",
      previewParam: "preview",
      previewValue: "pro"
    },
    window.PAYPAL_CONFIG || {}
  );


  const state = { preview: false, purch: null, expired: false, id: null, axes: null, busy: false };

  /* ---------- 유틸 ---------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = (v) => Math.round(v);
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function hasBatchim(word) {
    const w = String(word || "").trim();
    if (!w) return false;
    const c = w.charCodeAt(w.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return false;
    return (c - 0xac00) % 28 !== 0;
  }
  function sync() {
    if (typeof window.ceptallSyncHeight === "function") {
      requestAnimationFrame(function () {
        try { window.ceptallSyncHeight(); } catch (e) {}
      });
    }
  }
  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(el._t || el._pt);
    el._pt = setTimeout(() => el.classList.remove("on"), 2400);
  }
  function TYPES() { return window.TYPES || []; }
  function DEEP() { return window.IDEAL_DEEP || {}; }
  function findType(id) {
    const all = TYPES();
    for (let i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  /* ---------- 결제 기록 · 30일 이용권 (PayPal) ----------
     · PayPal 주문이 COMPLETED 로 끝나면 바로 이 브라우저에 기록한다.
       { provider:"paypal", orderId, captureId, payerId, status:"COMPLETED",
         amount, currency, product, at, expiresAt }
     · 만료일(expiresAt)은 결제 시각 + accessDays(30)일.
  ------------------------------------------------ */
  function loadPurchase() {
    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || !d.orderId) return null;
      return d;
    } catch (e) {
      return null;
    }
  }
  function savePurchase(rec) {
    state.purch = rec;
    state.expired = false;
    try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(rec)); } catch (e) {}
  }
  function clearPurchase() {
    state.purch = null;
    try { localStorage.removeItem(CONFIG.storageKey); } catch (e) {}
  }
  // 기간제 이용권 — 저장된 만료 시각이 없으면 결제 시각 + accessDays일
  function recordExpiry(rec) {
    if (!rec) return null;
    if (rec.expiresAt) {
      const t = Date.parse(rec.expiresAt);
      if (!isNaN(t)) return t;
    }
    const at = Date.parse(rec.at || "");
    const days = Number(CONFIG.accessDays);
    if (!isNaN(at) && days > 0) return at + days * 86400000;
    return null;
  }
  function recordValid(rec) {
    if (!rec || !rec.orderId) return false;
    if (rec.status && rec.status !== "COMPLETED") return false;
    const t = recordExpiry(rec);
    return t === null || t > Date.now();
  }
  function expirePurchase() {
    state.purch = null;
    state.expired = true;
    try { localStorage.removeItem(CONFIG.storageKey); } catch (e) {}
  }
  function fmtDay(iso) {
    const t = Date.parse(iso || "");
    if (isNaN(t)) return "";
    const d = new Date(t);
    return d.getFullYear() + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + ("0" + d.getDate()).slice(-2);
  }
  function isUnlocked() {
    return !!(state.preview || recordValid(state.purch));
  }

  /* =========================================================
     취향 축 (6개) — 해석 · 데이트 코스 조각
     ========================================================= */
  const AXIS6_SRC = [
    {
      key: "warm", label: "다정함",
      high: "다정함이 높아요. 표현이 잦은 사람에게 끌리고, 챙김을 받으면 금방 마음이 열려요. 대신 표현이 적은 사람을 '마음이 없는 사람'으로 오해하기 쉬워요.",
      low: "다정함은 낮은 편이에요. 과한 애정 표현보다 적당한 거리감이 편해요. 다정함이 사랑의 언어인 사람과는 속도를 맞추는 대화가 꼭 필요해요.",
      hShort: "표현과 챙김이 많은 쪽",
      lShort: "표현보다 거리감이 편한 쪽",
      day: { t: "동네 국물 맛집", d: "대기 짧고 자리가 편한 곳. 국물 요리에 말이 잘 붙어요.", c: "1.2만" },
      night: { t: "포장해서 집에서 영화", d: "배달이나 포장으로 부담 없이. 설거지는 같이 하는 게 포인트.", c: "1.5만" },
      closer: { t: "동네 한 바퀴 산책", d: "손잡고 20분만 걸어도 이 사람에게는 충분한 마무리예요.", c: "0" }
    },
    {
      key: "thrill", label: "설렘",
      high: "설렘이 높아요. 새로움과 약간의 긴장이 있어야 심장이 뛰어요. 잔잔한 관계가 이어지면 '심심하다'는 느낌이 먼저 와요.",
      low: "설렘은 낮은 편이에요. 갑작스러운 이벤트보다 예측 가능한 리듬에서 마음이 놓여요. 놀라게 하는 서프라이즈가 오히려 부담이 될 수 있어요.",
      hShort: "새로움과 긴장을 원하는 쪽",
      lShort: "잔잔하고 예측 가능한 쪽",
      day: { t: "핫플 원정 + 웨이팅", d: "대기 30분은 기대감. 근처 골목 구경하며 시간 보내기.", c: "2.5만" },
      night: { t: "루프탑이나 이자카야", d: "사람 많고 음악 있는 곳. 늦게까지 열려 있는 데가 좋아요.", c: "3만" },
      closer: { t: "노래방 한 시간", d: "짧게, 신나게. 목이 쉬면 끝내는 게 요령이에요.", c: "1만" }
    },
    {
      key: "stable", label: "안정감",
      high: "안정감이 높아요. 약속이 지켜지고 패턴이 유지될 때 마음이 놓여요. 갑작스러운 변경은 애정 문제로까지 느껴질 수 있어요.",
      low: "안정감은 낮은 편이에요. 정해진 것보다 그때그때의 흐름이 편해요. 상대가 계획을 원하면 전부 맞추기보다 절반만 맞춰보세요.",
      hShort: "약속과 패턴이 중요한 쪽",
      lShort: "정해두기보다 흐름이 편한 쪽",
      day: { t: "예약되는 조용한 식당", d: "대기 없이 들어가 앉는 순간이 이 사람에게는 안정감이에요.", c: "2만" },
      night: { t: "익숙한 단골집", d: "새로 도전하기보다 늘 가던 곳. 편한 자리가 관계를 편하게 해요.", c: "2만" },
      closer: { t: "차 안에서 30분", d: "목적지 없이 이야기하는 시간. 이 사람에게는 이게 데이트의 핵심이에요.", c: "0.3만" }
    },
    {
      key: "free", label: "자유로움",
      high: "자유로움이 높아요. 구속받지 않는다는 느낌이 관계의 안전장치예요. 연락 빈도나 일정을 정해두면 오히려 멀어져요.",
      low: "자유로움은 낮은 편이에요. 정해진 약속과 계획이 편안해요. 상대의 즉흥에 휘둘리면 불안해지니 미리 말해두세요.",
      hShort: "즉흥과 여백이 필요한 쪽",
      lShort: "정해진 계획이 편한 쪽",
      day: { t: "드라이브 + 즉흥 목적지", d: "지도에 찍지 않고 끌리는 쪽으로. 중간에 멈추는 게 포인트.", c: "1.5만" },
      night: { t: "야경 명당 찾아가기", d: "사람 적은 곳, 조용한 언덕. 말이 없어도 좋아요.", c: "0.5만" },
      closer: { t: "편의점 야식", d: "차 안에서 컵라면. 이 사람에게는 이게 최고의 마무리예요.", c: "0.6만" }
    },
    {
      key: "talk", label: "대화력",
      high: "대화력이 높아요. 말이 통하는 순간에 마음이 열려요. 대화가 줄면 관계가 식었다고 느끼는 편이에요.",
      low: "대화력은 낮은 편이에요. 말보다 함께하는 시간으로 마음을 확인해요. 긴 대화를 요구받으면 지칠 수 있어요.",
      hShort: "말이 통해야 하는 쪽",
      lShort: "말보다 함께함이 중요한 쪽",
      day: { t: "오래 앉아 있는 카페", d: "두 시간 앉아 있어도 눈치 없는 곳. 대화가 길어질 거예요.", c: "1.5만" },
      night: { t: "조용한 와인바", d: "음악 작고 테이블 간격 넓은 곳. 목소리 낮추고 오래.", c: "3.5만" },
      closer: { t: "서점 구경", d: "각자 책 한 권 골라 바꿔 읽기. 다음 대화의 재료가 돼요.", c: "1만" }
    },
    {
      key: "mood", label: "감성",
      high: "감성이 높아요. 분위기와 디테일이 마음에 오래 남아요. 장면이 어색하면 관계도 어색하게 느껴져요.",
      low: "감성은 낮은 편이에요. 분위기보다 실제 대화와 행동이 중요해요. 상대가 분위기를 원하면 솔직하게 말해두세요.",
      hShort: "분위기와 디테일이 중요한 쪽",
      lShort: "분위기보다 실제가 중요한 쪽",
      day: { t: "빛 좋은 전시", d: "사진 찍기 좋은 조명. 관람 후 카페에서 감상 나누기.", c: "1.8만" },
      night: { t: "노을 시간 야외 테라스", d: "해 질 때 30분이 이 사람의 하이라이트예요.", c: "2.5만" },
      closer: { t: "작은 공연이나 재즈바", d: "말 없이 음악 듣는 시간. 이 사람에게는 이게 애정 표현이에요.", c: "2만" }
    }
  ];

  var AXIS6 = LC(AXIS6_SRC);
  function relocalize() { AXIS6 = LC(AXIS6_SRC); }

  function axisMeta(key) {
    for (let i = 0; i < AXIS6.length; i++) if (AXIS6[i].key === key) return AXIS6[i];
    return null;
  }

  /* =========================================================
     궁합 — 취향 벡터 거리
     ========================================================= */
  function profileOf(t, axes) {
    const out = {};
    AXIS6.forEach(function (a) {
      out[a.key] = axes && typeof axes[a.key] === "number" ? axes[a.key] : (t.p[a.key] || 0) * 10;
    });
    return out;
  }

  function pairRow(me, other, axes) {
    const A = profileOf(me, axes);
    const B = profileOf(other, null);
    let d2 = 0;
    const diffs = [];
    AXIS6.forEach(function (a) {
      const diff = (A[a.key] - B[a.key]) / 10;
      d2 += diff * diff;
      diffs.push({ key: a.key, diff: Math.abs(A[a.key] - B[a.key]) });
    });
    const dist = Math.sqrt(d2 / AXIS6.length) / 10; // 0~1
    const score = clamp(round(100 - dist * 78), 24, 98);
    diffs.sort((x, y) => x.diff - y.diff);
    return { id: other.id, name: other.name, short: other.short, tagline: other.tagline, score: score, diffs: diffs, A: A, B: B };
  }

  function pairReason(row, isWarn, rank) {
    const near = row.diffs.slice(0, 2);
    const far = row.diffs.slice(-2).reverse();
    if (isWarn) {
      const f = far[((rank || 1) - 1) % far.length];
      const m = axisMeta(f.key);
      const aHi = row.A[f.key] >= row.B[f.key];
      if (koMode())
        return "‘" + m.label + "’에서 차이가 " + Math.round(f.diff / 10 * 10) + "점 나요. 한 사람은 " +
          (aHi ? m.hShort : m.lShort) + ", 다른 사람은 " + (aHi ? m.lShort : m.hShort) + "예요. 이 축은 설명 없이 지나가면 서로 상처가 돼요.";
      return trf("‘{label}’에서 차이가 {n}점 나요. 한 사람은 {a}, 다른 사람은 {b}예요. 이 축은 설명 없이 지나가면 서로 상처가 돼요.", {
        label: m.label, n: Math.round(f.diff / 10 * 10),
        a: aHi ? m.hShort : m.lShort, b: aHi ? m.lShort : m.hShort
      });
    }
    const nearText = near.map(function (n) {
      const m = axisMeta(n.key);
      return "‘" + m.label + "’";
    }).join(" · ");
    const top = near[0];
    const bothHigh = row.A[top.key] >= 60 && row.B[top.key] >= 60;
    if (koMode()) return nearText + " 결이 비슷해서 " + (bothHigh ? "같이 있을 때 리듬이 편해요." : "서로의 속도를 설명하지 않아도 통해요.");
    return trf("{near} — 결이 비슷해서 {tail}", {
      near: nearText,
      tail: bothHigh ? tr("같이 있을 때 리듬이 편해요.") : tr("서로의 속도를 설명하지 않아도 통해요.")
    });
  }

  function compatLists(me, axes) {
    const rows = TYPES().filter((t) => t.id !== me.id).map((t) => pairRow(me, t, axes));
    // 12유형 안에서 위아래로 펼쳐 보이도록 점수를 다시 매긴다 (가장 가까운 유형 96 · 가장 먼 유형 48)
    let lo = 999, hi = -999;
    rows.forEach(function (r) { if (r.score < lo) lo = r.score; if (r.score > hi) hi = r.score; });
    const span = hi - lo || 1;
    rows.forEach(function (r) { r.score = Math.round(48 + ((r.score - lo) / span) * 48); });
    rows.sort((x, y) => y.score - x.score || (x.id < y.id ? -1 : 1));
    return { top: rows.slice(0, 3), warn: rows.slice(-3).reverse() };
  }

  /* =========================================================
     리포트 HTML
     ========================================================= */
  function secTitle(no, text, sub) {
    return '<div class="pro-sec-title"><b>' + no + "</b><span>" + text + (sub ? "<i>" + sub + "</i>" : "") + "</span></div>";
  }
  function faceOf(id) {
    const t = findType(id);
    if (!t || !window.Illust) return "";
    try { return window.Illust.charArt(Object.assign({ crop: true }, t.art)); } catch (e) { return ""; }
  }
  function meterHTML(label, v, lo, mid, hi, warn) {
    const verdict = v >= 68 ? hi : v >= 42 ? mid : lo;
    return '<div class="pro-meter' + (warn ? " is-warn" : "") + '">' +
      '<div class="pm-top"><span>' + label + "</span><b>" + v + "</b></div>" +
      '<div class="bar"><i data-w="' + v + '" style="width:0"></i></div>' +
      "<em>" + verdict + "</em></div>";
  }

  function summaryHTML(me, deep, axes) {
    const idx = {
      spark: axes.thrill,
      stable: axes.stable,
      express: axes.warm
    };
    const top2 = AXIS6.slice().sort((a, b) => axes[b.key] - axes[a.key]).slice(0, 2);
    return secTitle("01", tr("한 장 요약"), tr("지금 상태")) +
      '<div class="pro-card">' +
      '<div class="pro-sumbox"><span class="pro-face">' + faceOf(me.id) + "</span>" +
      "<div><b>" + esc(me.name) + "</b><span>" + esc(me.tagline) + "</span></div></div>" +
      "<p>" + esc(deep.tag) + "</p>" +
      '<div class="pro-meters">' +
      meterHTML(tr("설렘 온도"), idx.spark, tr("잔잔함이 편한 편"), tr("중간"), tr("새로움이 필요")) +
      meterHTML(tr("안정 욕구"), idx.stable, tr("흐름대로가 편함"), tr("중간"), tr("약속과 패턴이 중요")) +
      meterHTML(tr("표현력"), idx.express, tr("담아두는 편"), tr("중간"), tr("표현이 빠른 편")) +
      "</div>" +
      '<div class="pro-tags">' + top2.map((a) => "<span>#" + a.label + " " + axes[a.key] + "</span>").join("") + "</div>" +
      "</div>";
  }

  function reasonHTML(axes) {
    const sorted = AXIS6.slice().sort((a, b) => axes[b.key] - axes[a.key]);
    const tops = sorted.slice(0, 3);
    const bottom = sorted[sorted.length - 1];
    return secTitle("02", tr("내 취향의 진짜 이유"), tr("축 해석")) +
      '<div class="pro-card"><p class="pro-lead">' + tr("10문항에서 가장 크게 올라간 축과 가장 낮게 남은 축이에요. 이 조합이 데이트에서 편한 순간과 불편한 순간을 갈라요.") + '</p>' +
      tops.map(function (a) {
        return '<div class="pro-cell"><b>' + a.label + " " + axes[a.key] + "</b><p>" + esc(a.high) + "</p></div>";
      }).join("") +
      '<div class="pro-cell"><b>' + bottom.label + " " + axes[bottom.key] + "</b><p>" + esc(bottom.low) + "</p></div>" +
      "</div>";
  }

  function relationHTML(deep) {
    return secTitle("03", tr("관계 성향 심화"), tr("패턴과 갈등")) +
      '<div class="pro-card"><h4><span class="ico">💗</span>' + tr("연애의 반복 패턴") + '</h4><p>' + esc(deep.rel.pattern) + "</p>" +
      '<div class="pro-tip"><span class="ti">🔍</span><span><b>' + tr("상대가 서운해하는 지점") + '</b><br>' + esc(deep.rel.blind) + "</span></div></div>" +
      '<div class="pro-card"><h4><span class="ico">🌩</span>' + tr("갈등이 터지는 장면") + '</h4><p>' + esc(deep.rel.conflict) + "</p>" +
      '<div class="pro-tip"><span class="ti">🛠</span><span><b>' + tr("화해 문장") + '</b><br>' + esc(deep.rel.reconcile) + "</span></div></div>" +
      '<div class="pro-card"><h4><span class="ico">🪢</span>' + tr("오래 가려면") + '</h4><p>' + esc(deep.rel.longterm) + "</p></div>";
  }

  function stageHTML(deep) {
    return secTitle("04", tr("첫 3개월 로드맵"), tr("시간별")) +
      '<div class="pro-card"><div class="pro-week">' +
      deep.stage.map((s) => '<div class="pw-row"><span class="pw-day">' + s.when + "</span><span>" + esc(s.what) + "</span></div>").join("") +
      "</div></div>";
  }

  function courseHTML(axes, deep) {
    const sorted = AXIS6.slice().sort((a, b) => axes[b.key] - axes[a.key]);
    const A = sorted[0], B = sorted[1];
    const courseA = [
      { time: "12:00", stop: A.day },
      { time: "15:30", stop: B.day },
      { time: "18:30", stop: A.closer }
    ];
    const courseB = [
      { time: "18:00", stop: A.night },
      { time: "20:30", stop: B.night },
      { time: "22:00", stop: B.closer }
    ];
    function render(title, sub, list) {
      return '<div class="pro-cell"><b>' + title + "</b><p class=\"pro-lead\" style=\"margin:4px 0 8px\">" + sub + "</p>" +
        list.map(function (x) {
          return '<div class="pw-row"><span class="pw-day">' + x.time + "</span><span><b>" + esc(x.stop.t) + "</b> · " + esc(x.stop.d) +
            ' <i class="pro-cost">' + x.stop.c + "</i></span></div>";
        }).join("") + "</div>";
    }
    return secTitle("05", tr("맞춤 데이트 코스"), tr("취향 조합")) +
      '<div class="pro-card"><p class="pro-lead">' + trf("가장 높은 두 축({a} · {b})으로 짠 동선이에요. 시간은 예시이니 이동 거리에 맞춰 조절하세요.", { a: A.label, b: B.label }) + '</p>' +
      render(tr("낮 코스 · 첫 만남에"), tr("12시 시작, 6시 반 마무리"), courseA) +
      render(tr("밤 코스 · 익숙해진 사이에"), tr("6시 시작, 10시 마무리"), courseB) +
      '<div class="pro-tip"><span class="ti">💰</span><span><b>' + tr("예상 예산") + '</b><br>' + esc(deep.budget) + "</span></div>" +
      '<div class="pro-tip" style="margin-top:7px"><span class="ti">☔</span><span><b>' + tr("비 오는 날 대안") + '</b><br>' + esc(deep.rain) + "</span></div>" +
      deep.dateTip.map((t) => '<div class="pro-tip" style="margin-top:7px"><span class="ti">✅</span><span>' + esc(t) + "</span></div>").join("") +
      "</div>";
  }

  function compatHTML(me) {
    const lists = compatLists(me, state.axes);
    function row(r, rank, isWarn) {
      return '<div class="pc-row' + (isWarn ? " is-warn" : "") + '">' +
        '<div class="pc-top"><span class="pc-rank">' + rank + "</span>" +
        '<span class="pc-face">' + faceOf(r.id) + "</span>" +
        "<b>" + esc(r.short) + "</b>" +
        '<span class="pc-nick">' + esc(r.name) + '</span><span class="pc-score">' + r.score + "</span></div>" +
        '<div class="pc-bar"><i style="width:' + r.score + '%"></i></div>' +
        (r.tagline ? '<p class="pc-meta">“' + esc(r.tagline) + '”</p>' : "") +
        '<p class="' + (isWarn ? "pc-bad" : "") + '">' + esc(pairReason(r, isWarn, rank)) + "</p>" +
        "</div>";
    }
    return secTitle("06", tr("잘 맞는 이상형 · 주의할 이상형"), tr("12유형")) +
      '<div class="pro-card"><h4><span class="ico">💞</span>' + tr("잘 맞는 이상형 TOP 3") + '</h4>' +
      '<p class="pro-lead">' + tr("취향 축이 가까운 순서예요. 대화의 템포와 원하는 속도가 비슷해 부딪힘이 적어요.") + '</p>' +
      '<div class="pro-compat">' + lists.top.map((r, i) => row(r, i + 1, false)).join("") + "</div></div>" +
      '<div class="pro-card"><h4><span class="ico">⚠️</span>' + tr("주의할 이상형 TOP 3") + '</h4>' +
      '<p class="pro-lead">' + tr("끌리지만 설명 없이 지나가면 서로 상처가 되는 조합이에요. 다른 점을 미리 알면 오히려 오래 갈 수 있어요.") + '</p>' +
      '<div class="pro-compat">' + lists.warn.map((r, i) => row(r, i + 1, true)).join("") + "</div></div>";
  }

  function weeklyHTML(deep) {
    return secTitle("07", tr("이번 주 연애 루틴"), tr("바로 해보기")) +
      '<div class="pro-card"><ul class="pro-steps">' +
      deep.weekly.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul></div>";
  }

  function axisHTML(axes) {
    return secTitle("08", tr("취향 축 정밀 해석"), tr("6축")) +
      '<div class="pro-card"><p class="pro-lead">' + tr("축이 높을수록 그 요소가 관계에서 크게 작동해요. 60 이상은 강한 취향, 40 이하는 거의 필요 없는 취향으로 읽었어요.") + '</p>' +
      AXIS6.map(function (a) {
        const v = axes[a.key];
        const note = v >= 60 ? a.high : v <= 40 ? a.low
          : (koMode() ? a.label + "은 중간이에요. " + a.hShort + "과 " + a.lShort + " 사이에서 상황에 따라 오가요."
            : trf("{label}은 중간이에요. {hi}과 {lo} 사이에서 상황에 따라 오가요.", { label: a.label, hi: a.hShort, lo: a.lShort }));
        return '<div class="pro-axis"><div class="pa-top"><b>' + a.label + '</b><span>' + v + '%</span></div>' +
          '<div class="pa-bar"><i style="width:' + v + '%"></i></div><p>' + esc(note) + "</p></div>";
      }).join("") + "</div>";
  }

  function reportHTML(me, axes) {
    const deep = DEEP()[me.id];
    if (!deep) return '<div class="pro-card"><p>' + tr("리포트 데이터를 찾지 못했어요. 페이지를 새로고침해 주세요.") + '</p></div>';
    const demoNote = state.demoAxes
      ? '<div class="pro-tip" style="margin-bottom:12px"><span class="ti">🧪</span><span>' + tr("미리보기용 예시 취향 축으로 만든 리포트예요. 실제 방문자에게는 본인 응답으로 계산됩니다.") + '</span></div>' 
      : "";
    return demoNote +
      '<div class="pro-wrap">' +
      summaryHTML(me, deep, axes) +
      reasonHTML(axes) +
      relationHTML(deep) +
      stageHTML(deep) +
      courseHTML(axes, deep) +
      compatHTML(me) +
      weeklyHTML(deep) +
      axisHTML(axes) +
      '<p class="pro-fine">' + tr("이 리포트는 10문항 응답과 유형을 바탕으로 만든 참고용 해석이에요. 사람은 유형보다 훨씬 복잡하니, 재미와 대화의 재료로 써 주세요.") + '</p>' +
      "</div>";
  }

  /* =========================================================
     잠금 카드 · 블러 미리보기
     ========================================================= */
  function truncate(str, n) {
    const s = String(str || "");
    return s.length > n ? s.slice(0, n).replace(/\s+$/, "") + "…" : s;
  }
  /* 블러 샘플 — 실제 리포트에서 뽑은 3줄 티저 */
  function teaserHTML(me) {
    const deep = DEEP()[me.id];
    if (!deep) return "";
    const rows = [
      ["💗", tr("연애의 반복 패턴"), truncate(deep.rel.pattern, 58)],
      ["🌩", tr("갈등이 터지는 장면"), truncate(deep.rel.conflict, 50)],
      ["💞", tr("잘 맞는 이상형 TOP 3"), compatLists(me, state.axes).top.map((r) => r.short + " " + r.score).join(" · ")]
    ];
    return '<div class="pro-blur"><div class="pro-blur-in">' +
      rows.map((r) => '<div class="pb-row"><span>' + r[0] + "</span><div><b>" + r[1] + "</b><p>" + esc(r[2]) + "</p></div></div>").join("") +
      '</div><span class="pro-blur-tag">🔒 ' + esc(pt("sampleTag")) + "</span></div>";
  }

  /* 30일 올패스 · 3개 앱 공통 배지 (이 앱은 is-cur 로 강조) */
  function passStripHTML() {
    const apps = [
      ["🧠", "appMbti", "mbti"],
      ["💘", "appIdeal", "ideal"],
      ["🔮", "appTarot", "tarot"]
    ];
    return '<div class="pass-strip">' +
      '<span class="pass-pill">✦ ' + esc(pt("passBadge", { n: CONFIG.accessDays })) + "</span>" +
      '<span class="pass-sub">' + esc(pt("passSub", { n: CONFIG.accessDays })) + "</span>" +
      "</div>" +
      '<div class="pass-apps">' +
      apps.map(function (a) {
        return '<span class="pass-app' + (a[2] === "ideal" ? " is-cur" : "") + '"><i>' + a[0] + "</i>" + esc(pt(a[1])) + "<b>✓</b></span>";
      }).join("") +
      "</div>";
  }

  /* ---------- 잠금 카드 · PayPal 결제 영역 ---------- */
  function payBoxHTML(scope) {
    return '<div class="pp-box">' +
      '<div class="pp-head"><b>' + esc(pt("payTitle")) + "</b><span>" + esc(CONFIG.priceText) + "</span></div>" +
      '<p class="pp-sub">' + esc(pt("paySub", { n: CONFIG.accessDays })) + "</p>" +
      '<div class="pp-host" id="pp-host-' + scope + '"><div class="pp-loading">' + esc(pt("loading")) + "</div></div>" +
      '<div class="pp-note" id="pp-note-' + scope + '" role="status" aria-live="polite"></div>' +
      '<p class="pp-fine">' + esc(pt("secure")) + "</p>" +
      "</div>";
  }

  function lockHTML() {
    const feats = [pt("feat1"), pt("feat2"), pt("feat3"), pt("feat4")];
    return '<div class="pro-lock">' +
      passStripHTML() +
      "<h3>" + esc(pt("lockHead")) + "</h3>" +
      (state.expired
        ? '<div class="pro-notice is-err" style="margin-bottom:12px"><span>⏳</span><span>' + esc(pt("expired", { n: CONFIG.accessDays })) + "</span></div>"
        : "") +
      '<p class="pass-line">' + pt("passLine", { n: CONFIG.accessDays }) + "</p>" +
      '<p class="lock-desc">' + tr("지금 본 무료 결과는 유형과 기본 취향까지예요. 심화 리포트는 <b>내 응답 축까지 반영해서</b> 관계 패턴, 데이트 코스, 궁합을 더 구체적으로 봐요.") + "</p>" +
      teaserHTML(state.typeObj) +
      '<p class="feats-head">' + esc(pt("featsHead")) + "</p>" +
      '<ul class="pro-feats">' + feats.map((f) => '<li><span class="tick">✦</span><span>' + f + "</span></li>").join("") + "</ul>" +
      '<div class="pro-price-row"><span class="pro-price">' + esc(CONFIG.priceText) + "<small>" + esc(pt("priceSmall", { n: CONFIG.accessDays })) + "</small></span>" +
      '<span class="value-note">' + esc(pt("valueNote")) + "</span></div>" +
      payBoxHTML("main") +
      '<p class="pro-lockfoot">' + esc(pt("lockFoot", { n: CONFIG.accessDays })) + "</p>" +
      "</div>";
  }

  function openBarHTML() {
    if (state.preview) {
      return '<div class="pro-openbar is-preview"><span class="dot-live"></span><span>' + tr("심화 미리보기 모드예요 — 실제 결제 없이 열린 화면") + '</span>' +
        '<button class="ob-btn" type="button" data-pro-act="preview-off">' + tr("끄기") + '</button></div>';
    }
    const rec = state.purch || {};
    const until = rec.expiresAt ? fmtDay(rec.expiresAt) : "";
    return '<div class="pro-openbar"><span class="dot-live"></span><span>' + esc(pt("openBar")) +
      (rec.orderId ? ' · <code class="pp-oid">' + esc(rec.orderId) + "</code>" : "") +
      (until ? " · " + esc(pt("untilLabel", { d: until })) : "") + "</span>" +
      (rec.orderId ? '<button class="ob-btn" type="button" data-pro-act="copy">' + esc(pt("copy")) + "</button>" : "") +
      "</div>";
  }

  /* =========================================================
     붙이기
     ========================================================= */
  function animateMeters(root) {
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(root.querySelectorAll(".pro-meter .bar > i"), function (i) {
        i.style.width = (i.dataset.w || 0) + "%";
      });
      Array.prototype.forEach.call(root.querySelectorAll(".pro-axis .pa-bar > i"), function (i) {
        const w = i.style.width;
        i.style.width = "0%";
        requestAnimationFrame(function () { i.style.width = w; });
      });
    });
  }

  function bindPro(root) {
    Array.prototype.forEach.call(root.querySelectorAll("[data-pro-act]"), function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        const act = btn.getAttribute("data-pro-act");
        if (act === "copy") copyOrderId();
        else if (act === "preview-on") {
          state.preview = true;
          state.demoAxes = !state.axesFromQuiz;
          rerender();
          toast(tr("심화 미리보기 모드로 열었어요 · 저장되지 않아요"));
        } else if (act === "preview-off") {
          state.preview = false;
          rerender();
        }
      });
    });
  }

  function attachIdeal(id, axes) {
    const me = findType(id);
    if (!me) return;
    state.id = id;
    state.typeObj = me;
    state.axesFromQuiz = axes || null;
    state.axes = profileOf(me, axes);
    const host = document.getElementById("ideal-pro");
    if (!host) return;

    const head = '<div class="pro-hd"><h2><span class="spark">✦</span>' + tr("이상형 심화 리포트") + '<span class="pro-badge">PRO</span></h2>' +
      '<p class="pro-sub">' + tr("유형과 취향 축을 함께 읽어요") + '</p></div>';
    host.innerHTML = head + (isUnlocked()
      ? openBarHTML() + reportHTML(state.typeObj, state.axes)
      : lockHTML());
    bindPro(host);
    if (!isUnlocked()) mountPayPal("main");
    animateMeters(host);
    sync();
  }

  function rerender() {
    if (state.id) attachIdeal(state.id, state.axesFromQuiz);
  }

  /* =========================================================
     PayPal Checkout (JavaScript SDK · 클라이언트 온리)
     · Client ID는 공개 값이라 프론트엔드에 둔다. Secret key는 절대 넣지 않는다.
     · createOrder($2.99 USD) → actions.order.capture()
       → status === "COMPLETED" 이면 즉시 30일 이용권을 열고 Order ID를 남긴다.
     · 취소·오류는 깨지지 않고 5개국어 안내 문구로 알려 준다.
     ========================================================= */

  /* 결제 UI 문구 — 언어별 */
  const PAY_TX = {
    ko: {
      payTitle: "PayPal로 결제하고 3개 앱 바로 열기",
      paySub: "{n}일 올패스 · 결제가 끝나면 이 브라우저에서 세 앱 심화가 모두 열려요",
      loading: "PayPal 결제 버튼을 불러오는 중…",
      sdkFail: "PayPal 결제 버튼을 불러오지 못했어요. 네트워크를 확인한 뒤 새로고침해 주세요.",
      noRender: "이 브라우저에서는 PayPal 결제 버튼을 표시할 수 없어요. 다른 브라우저에서 열어 주세요.",
      capturing: "결제를 확인하는 중이에요…",
      opened: "결제가 완료됐어요 · 심화 리포트를 열었어요",
      notCompleted: "결제가 아직 완료되지 않았어요(상태 {status}). 주문 ID {id} — PayPal 활동 내역에서 확인해 주세요.",
      captureFail: "결제는 진행됐지만 확인에 실패했어요. PayPal 활동 내역의 주문 ID로 확인한 뒤 새로고침해 주세요.",
      cancel: "결제를 취소했어요. 필요할 때 다시 눌러 주세요.",
      error: "결제 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
      secure: "결제는 PayPal에서 안전하게 처리되고, 카드 정보는 이 사이트에 저장되지 않아요.",
      lockFoot: "PayPal 계정이나 카드로 1회 결제하면 {n}일 동안 이 브라우저에서 MBTI·이상형 도감·타로&사주 심화 리포트가 모두 열려요. 주문 ID는 화면과 이 브라우저에 남아 결제 확인에 쓸 수 있어요.",
      expired: "이용 기간({n}일)이 끝나 잠금 상태로 돌아갔어요. 다시 결제하면 바로 열려요.",
      openBar: "심화 리포트 열림 · PayPal 결제",
      orderIdLabel: "주문 ID",
      untilLabel: "{d}까지",
      copy: "주문 ID 복사",
      copied: "주문 ID를 복사했어요",
      passBadge: "ceptall 30일 올패스",
      passSub: "{n}일 · 3개 앱",
      passLine: "한 번 결제로 <b>MBTI · 이상형 도감 · 타로&사주</b> 심화 리포트가 {n}일 동안 <b>모두</b> 열려요.",
      lockHead: "심화 리포트 전체 열기 — 30일 올패스",
      appMbti: "MBTI 심화",
      appIdeal: "이상형 도감 심화",
      appTarot: "타로 & 사주 심화",
      sampleTag: "실제 리포트 샘플 · 결제하면 선명하게 열려요",
      featsHead: "결제 즉시 열리는 것",
      feat1: "<b>내 취향의 진짜 이유</b> — 6개 축으로 보는 편한 순간과 불편한 순간",
      feat2: "<b>관계 성향 심화</b> — 반복 패턴, 서운함, 갈등 장면과 화해 문장",
      feat3: "<b>첫 3개월 로드맵</b> — 시기별로 무엇을 말하고 맞춰야 하는지",
      feat4: "<b>맞춤 데이트 코스 2개</b> — 동선·예산·비 오는 날 대안까지",
      priceSmall: "{n}일 · 3개 앱 모두",
      valueNote: "커피 한 잔보다 저렴한 30일"
    },
    en: {
      payTitle: "Pay with PayPal and open all 3 apps",
      paySub: "{n}-day all-pass · once payment completes, all three deep reports open in this browser",
      loading: "Loading PayPal checkout…",
      sdkFail: "Couldn't load the PayPal checkout button. Check your connection and refresh the page.",
      noRender: "PayPal checkout can't be shown in this browser. Please open this page in another browser.",
      capturing: "Confirming your payment…",
      opened: "Payment complete · your deep report is open",
      notCompleted: "The payment isn't complete yet (status: {status}). Order ID {id} — you can check it in your PayPal activity.",
      captureFail: "The payment went through but confirmation failed. Check the order ID in your PayPal activity, then refresh the page.",
      cancel: "Payment cancelled. You can try again whenever you like.",
      error: "Something went wrong during checkout. Please try again in a moment.",
      secure: "Payment is processed securely by PayPal. Card details are never stored on this site.",
      lockFoot: "One payment with PayPal or a card opens the MBTI, Ideal Type and Tarot & Saju deep reports in this browser for {n} days. Your order ID stays on screen and in this browser so you can check the payment.",
      expired: "Your {n}-day pass has ended and the report is locked again. Pay again to reopen it.",
      openBar: "Deep report open · paid with PayPal",
      orderIdLabel: "Order ID",
      untilLabel: "until {d}",
      copy: "Copy order ID",
      copied: "Order ID copied",
      passBadge: "ceptall 30-day all-pass",
      passSub: "{n} days · 3 apps",
      passLine: "One payment opens <b>all three</b> deep reports — <b>MBTI, Ideal Type and Tarot & Saju</b> — for {n} days.",
      lockHead: "Unlock the full deep reports — 30-day all-pass",
      appMbti: "MBTI deep",
      appIdeal: "Ideal Type deep",
      appTarot: "Tarot & Saju deep",
      sampleTag: "Sample lines from the real report · sharp once unlocked",
      featsHead: "Opens the moment you pay",
      feat1: "<b>Why you like what you like</b> — the moments that feel easy and uneasy across 6 axes",
      feat2: "<b>Relationship patterns</b> — repeating loops, what hurts them, conflict scenes and repair lines",
      feat3: "<b>First 3-month roadmap</b> — what to say and align at each stage",
      feat4: "<b>Two custom date routes</b> — route, budget and a rainy-day backup",
      priceSmall: "{n} days · all 3 apps",
      valueNote: "Less than one coffee for 30 days"
    },
    ja: {
      payTitle: "PayPalで支払って3アプリをすぐ開く",
      paySub: "{n}日オールパス · 決済が完了すると、このブラウザで3アプリの深掘りがすべて開きます",
      loading: "PayPal決済ボタンを読み込んでいます…",
      sdkFail: "PayPal決済ボタンを読み込めませんでした。通信状況を確認して再読み込みしてください。",
      noRender: "このブラウザではPayPal決済ボタンを表示できません。別のブラウザで開いてください。",
      capturing: "決済を確認しています…",
      opened: "決済が完了しました · 深掘りレポートを開きました",
      notCompleted: "決済がまだ完了していません（状態: {status}）。注文ID {id} — PayPalのアクティビティで確認してください。",
      captureFail: "決済は行われましたが確認に失敗しました。PayPalのアクティビティで注文IDを確認し、再読み込みしてください。",
      cancel: "決済をキャンセルしました。必要なときにまた押してください。",
      error: "決済中に問題が発生しました。しばらくしてからもう一度お試しください。",
      secure: "決済はPayPalで安全に処理され、カード情報がこのサイトに保存されることはありません。",
      lockFoot: "PayPalアカウントまたはカードで1回支払うと、{n}日間このブラウザでMBTI・理想のタイプ・タロット＆四柱の深掘りレポートがすべて開きます。注文IDは画面とこのブラウザに残るので、決済確認に使えます。",
      expired: "利用期間（{n}日）が終わり、再びロックされました。もう一度支払うとすぐに開きます。",
      openBar: "深掘りレポート表示中 · PayPal決済",
      orderIdLabel: "注文ID",
      untilLabel: "{d}まで",
      copy: "注文IDをコピー",
      copied: "注文IDをコピーしました",
      passBadge: "ceptall 30日オールパス",
      passSub: "{n}日 · 3アプリ",
      passLine: "1回の決済で<b>MBTI・理想のタイプ・タロット＆四柱</b>の深掘りレポートが{n}日間<b>すべて</b>開きます。",
      lockHead: "深掘りレポートをすべて開く — 30日オールパス",
      appMbti: "MBTI深掘り",
      appIdeal: "理想のタイプ深掘り",
      appTarot: "タロット＆四柱深掘り",
      sampleTag: "実際のレポートのサンプル · 決済すると鮮明に開きます",
      featsHead: "決済するとすぐに開く内容",
      feat1: "<b>好みの本当の理由</b> — 6つの軸で見る心地よい瞬間・苦手な瞬間",
      feat2: "<b>関係性の深掘り</b> — 繰り返すパターン、相手が寂しくなる点、衝突の場面と仲直りの一言",
      feat3: "<b>最初の3か月ロードマップ</b> — 時期ごとに何を話し、合わせるか",
      feat4: "<b>オーダーメイドのデートコース2つ</b> — 動線・予算・雨の日の代案まで",
      priceSmall: "{n}日 · 3アプリすべて",
      valueNote: "コーヒー1杯より安い30日間"
    },
    es: {
      payTitle: "Paga con PayPal y abre las 3 apps",
      paySub: "Pase total de {n} días · al completar el pago se abren los tres informes en este navegador",
      loading: "Cargando el botón de pago de PayPal…",
      sdkFail: "No se pudo cargar el botón de pago de PayPal. Revisa tu conexión y vuelve a cargar la página.",
      noRender: "PayPal no se puede mostrar en este navegador. Abre esta página en otro navegador.",
      capturing: "Confirmando el pago…",
      opened: "Pago completado · tu informe profundo está abierto",
      notCompleted: "El pago aún no está completo (estado: {status}). ID de pedido {id}: puedes comprobarlo en tu actividad de PayPal.",
      captureFail: "El pago se realizó pero la confirmación falló. Revisa el ID de pedido en tu actividad de PayPal y vuelve a cargar la página.",
      cancel: "Pago cancelado. Puedes intentarlo de nuevo cuando quieras.",
      error: "Hubo un problema durante el pago. Inténtalo de nuevo en un momento.",
      secure: "PayPal procesa el pago de forma segura. Los datos de tu tarjeta no se guardan en este sitio.",
      lockFoot: "Con un solo pago por PayPal o tarjeta se abren en este navegador los informes de MBTI, Tipo ideal y Tarot y Saju durante {n} días. El ID de pedido queda en pantalla y en este navegador para que puedas comprobar el pago.",
      expired: "Tu pase de {n} días ha terminado y el informe está bloqueado otra vez. Paga de nuevo para reabrirlo.",
      openBar: "Informe profundo abierto · pagado con PayPal",
      orderIdLabel: "ID de pedido",
      untilLabel: "hasta {d}",
      copy: "Copiar ID de pedido",
      copied: "ID de pedido copiado",
      passBadge: "Pase total de 30 días · ceptall",
      passSub: "{n} días · 3 apps",
      passLine: "Un solo pago abre <b>los tres</b> informes profundos — <b>MBTI, Tipo ideal y Tarot y Saju</b> — durante {n} días.",
      lockHead: "Abre todos los informes profundos — pase de 30 días",
      appMbti: "MBTI profundo",
      appIdeal: "Tipo ideal profundo",
      appTarot: "Tarot y Saju profundo",
      sampleTag: "Muestra del informe real · se ve nítido al desbloquear",
      featsHead: "Se abre en cuanto pagas",
      feat1: "<b>Por qué te gusta lo que te gusta</b> — los momentos cómodos e incómodos en 6 ejes",
      feat2: "<b>Patrones de relación</b> — bucles que repites, qué le duele, escenas de conflicto y frases para reconciliar",
      feat3: "<b>Hoja de ruta de los primeros 3 meses</b> — qué decir y acordar en cada etapa",
      feat4: "<b>Dos rutas de cita a medida</b> — recorrido, presupuesto y plan para días de lluvia",
      priceSmall: "{n} días · las 3 apps",
      valueNote: "Menos que un café por 30 días"
    },
    zh: {
      payTitle: "用 PayPal 付款，立即打开 3 个应用",
      paySub: "{n} 天全场通票 · 付款完成后，三个应用的深度报告将在本浏览器中全部打开",
      loading: "正在加载 PayPal 付款按钮…",
      sdkFail: "无法加载 PayPal 付款按钮。请检查网络后刷新页面。",
      noRender: "此浏览器无法显示 PayPal 付款按钮。请换一个浏览器打开。",
      capturing: "正在确认付款…",
      opened: "付款完成 · 深度报告已打开",
      notCompleted: "付款尚未完成（状态：{status}）。订单号 {id} — 可在 PayPal 交易记录中查看。",
      captureFail: "款项已支付，但确认失败。请在 PayPal 交易记录中核对订单号后刷新页面。",
      cancel: "已取消付款。需要时随时可以再试。",
      error: "付款过程中出现问题。请稍后再试。",
      secure: "付款由 PayPal 安全处理，银行卡信息不会保存在本站。",
      lockFoot: "用 PayPal 账户或银行卡付款一次，{n} 天内 MBTI、理想型图鉴、塔罗·四柱的深度报告将在此浏览器中全部开放。订单号会显示在页面上并保存在此浏览器中，便于核对付款。",
      expired: "{n} 天访问期已结束，报告重新上锁。再次付款即可打开。",
      openBar: "深度报告已打开 · PayPal 付款",
      orderIdLabel: "订单号",
      untilLabel: "至 {d}",
      copy: "复制订单号",
      copied: "订单号已复制",
      passBadge: "ceptall 30 天全场通票",
      passSub: "{n} 天 · 3 个应用",
      passLine: "一次付款即可在 {n} 天内<b>全部</b>打开 <b>MBTI · 理想型图鉴 · 塔罗与四柱</b> 深度报告。",
      lockHead: "解锁全部深度报告 — 30 天全场通票",
      appMbti: "MBTI 深读",
      appIdeal: "理想型图鉴深读",
      appTarot: "塔罗 · 四柱深读",
      sampleTag: "真实报告样本 · 解锁后清晰显示",
      featsHead: "付款后立即打开",
      feat1: "<b>你喜好的真正原因</b> — 用 6 个轴看舒服与不舒服的瞬间",
      feat2: "<b>关系模式深读</b> — 反复出现的模式、对方失落之处、冲突场景与和好话术",
      feat3: "<b>前 3 个月路线图</b> — 每个阶段该说什么、如何对齐",
      feat4: "<b>两套定制约会路线</b> — 动线、预算与雨天备选",
      priceSmall: "{n} 天 · 3 个应用全部",
      valueNote: "30 天不到一杯咖啡的价格"
    }
  };

  function payLang() {
    const I = window.I18N;
    let l = "ko";
    try {
      l = (I && typeof I.lang === "function") ? I.lang() : (I && I.lang) || "ko";
    } catch (e) {}
    l = String(l || "ko").slice(0, 2).toLowerCase();
    return PAY_TX[l] ? l : "en";
  }
  function pt(key, vars) {
    const pack = PAY_TX[payLang()] || PAY_TX.en;
    const s = pack[key] != null ? pack[key] : (PAY_TX.ko[key] != null ? PAY_TX.ko[key] : key);
    return String(s).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? vars[k] : m;
    });
  }

  /* ---------- SDK 로드 ---------- */
  let ppSdk = null;
  function paySdkUrl() {
    if (CONFIG.sdkUrl) return CONFIG.sdkUrl;
    return "https://www.paypal.com/sdk/js?client-id=" + encodeURIComponent(CONFIG.clientId) +
      "&currency=" + encodeURIComponent(CONFIG.currency || "USD") +
      "&intent=" + encodeURIComponent(CONFIG.intent || "capture");
  }
  function loadPayPal() {
    if (window.paypal && window.paypal.Buttons) return Promise.resolve(window.paypal);
    if (ppSdk) return ppSdk;
    ppSdk = new Promise(function (resolve, reject) {
      const s = document.createElement("script");
      s.src = paySdkUrl();
      s.async = true;
      s.onload = function () {
        if (window.paypal && window.paypal.Buttons) resolve(window.paypal);
        else reject(new Error("paypal-unavailable"));
      };
      s.onerror = function () { reject(new Error("paypal-sdk-error")); };
      (document.head || document.documentElement).appendChild(s);
    });
    ppSdk.catch(function () { ppSdk = null; });
    return ppSdk;
  }

  /* ---------- 안내 문구 ---------- */
  function payNote(scope, tone, msg) {
    const box = document.getElementById("pp-note-" + scope);
    if (!box) return;
    if (!msg) {
      box.className = "pp-note";
      box.innerHTML = "";
      return;
    }
    box.className = "pp-note is-on" + (tone === "err" ? " is-err" : tone === "ok" ? " is-ok" : "");
    box.innerHTML = '<span aria-hidden="true">' + (tone === "err" ? "⚠️" : tone === "ok" ? "✅" : "ℹ️") + "</span><span>" + esc(msg) + "</span>";
    sync();
  }

  function captureIdOf(details) {
    try {
      const pu = details.purchase_units && details.purchase_units[0];
      const cap = pu && pu.payments && pu.payments.captures && pu.payments.captures[0];
      return (cap && cap.id) || "";
    } catch (e) {
      return "";
    }
  }

  /* ---------- 버튼 렌더 + 결제 처리 ---------- */
  const ppInst = {};
  function mountPayPal(scope) {
    const host = document.getElementById("pp-host-" + scope);
    if (!host) return;
    // 언어 전환 등으로 잠금 카드를 다시 그릴 때 이전 PayPal 인스턴스를 먼저 정리한다
    if (ppInst[scope]) {
      try { ppInst[scope].close(); } catch (e) {}
      delete ppInst[scope];
    }
    host.innerHTML = '<div class="pp-loading">' + esc(pt("loading")) + "</div>";

    loadPayPal().then(function (paypal) {
      const live = document.getElementById("pp-host-" + scope);
      if (!live) return; // 화면이 다시 그려졌으면 그쪽에서 새로 붙인다
      live.innerHTML = "";

      let btn;
      try {
        btn = paypal.Buttons({
          style: { layout: "vertical", shape: "pill", color: "gold", label: "paypal", height: 48, tagline: false },
          createOrder: function (data, actions) {
            payNote(scope, "", "");
            return actions.order.create({
              intent: "CAPTURE",
              application_context: {
                brand_name: "ceptall",
                shipping_preference: "NO_SHIPPING",
                user_action: "PAY_NOW"
              },
              purchase_units: [{
                description: CONFIG.itemDesc,
                amount: { currency_code: CONFIG.currency, value: CONFIG.amount }
              }]
            });
          },
          onApprove: function (data, actions) {
            payNote(scope, "", pt("capturing"));
            return actions.order.capture().then(function (details) {
              const st = (details && details.status) || "";
              if (st !== "COMPLETED") {
                payNote(scope, "err", pt("notCompleted", {
                  status: st || "-",
                  id: (details && details.id) || data.orderID || "-"
                }));
                return;
              }
              const at = new Date();
              const rec = {
                provider: "paypal",
                orderId: details.id || data.orderID || "",
                captureId: captureIdOf(details),
                payerId: (details.payer && details.payer.payer_id) || "",
                status: "COMPLETED",
                amount: CONFIG.amount,
                currency: CONFIG.currency,
                product: CONFIG.productName,
                at: at.toISOString(),
                expiresAt: new Date(at.getTime() + Number(CONFIG.accessDays) * 86400000).toISOString()
              };
              savePurchase(rec);
              rerender();
              toast(pt("opened"));
            }).catch(function () {
              payNote(scope, "err", pt("captureFail"));
            });
          },
          onCancel: function () {
            payNote(scope, "", pt("cancel"));
          },
          onError: function () {
            payNote(scope, "err", pt("error"));
          }
        });
      } catch (e) {
        payNote(scope, "err", pt("noRender"));
        return;
      }

      if (btn && typeof btn.isEligible === "function") {
        let ok = true;
        try { ok = btn.isEligible(); } catch (e) { ok = false; }
        if (!ok) {
          payNote(scope, "err", pt("noRender"));
          return;
        }
      }
      ppInst[scope] = btn;
      const p = btn.render(live);
      if (p && typeof p.then === "function") {
        p.then(function () {
          payNote(scope, "", "");
        }, function () {
          // 버튼이 실제로 그려졌으면 안내문을 띄우지 않는다
          if (!live.querySelector("iframe")) payNote(scope, "err", pt("sdkFail"));
        });
      }
    }).catch(function () {
      const live = document.getElementById("pp-host-" + scope);
      if (live) live.innerHTML = '<div class="pp-note is-on is-err"><span aria-hidden="true">⚠️</span><span>' + esc(pt("sdkFail")) + "</span></div>";
    });
  }

  function copyOrderId() {
    const id = (state.purch && state.purch.orderId) || "";
    if (!id) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(id).then(function () { toast(pt("copied")); }, function () { toast(id); });
        return;
      }
    } catch (e) {}
    toast(id);
  }

  /* =========================================================
     부트
     ========================================================= */
  function previewFromUrl() {
    try {
      return new URLSearchParams(location.search).get(CONFIG.previewParam) === CONFIG.previewValue;
    } catch (e) {
      return false;
    }
  }

  function init() {
    relocalize();
    if (window.I18N) {
      window.I18N.onChange(function () {
        relocalize();
        if (state.id) rerender();
      });
    }
    state.preview = state.preview || previewFromUrl();
    state.purch = loadPurchase();

    // 기간제 검증 — 저장된 만료 시각이 지났으면 잠금 화면으로 되돌린다
    if (state.purch) {
      const exp = recordExpiry(state.purch);
      if (exp !== null && exp <= Date.now()) expirePurchase();
    }

    if (state.preview) document.documentElement.setAttribute("data-pro-preview", "1");

    if (state.preview) {
      if (state.id) {
        if (!state.axesFromQuiz) state.demoAxes = true;
        rerender();
      } else if (window.IdealLab && typeof window.IdealLab.demo === "function") {
        state.demoAxes = true;
        window.IdealLab.demo("poet");
      }
    }
  }
  window.ProIdeal = {
    attach: attachIdeal,
    isUnlocked: isUnlocked,
    config: CONFIG
  };
  window.Pro = window.Pro || {};
  window.Pro.attachIdeal = attachIdeal;
  window.Pro.isUnlocked = isUnlocked;

  state.preview = previewFromUrl();

  function bootPro() {
    if (window.I18N && window.I18N.ready) window.I18N.ready.then(init);
    else init();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPro);
  } else {
    bootPro();
  }
})(window, document);
