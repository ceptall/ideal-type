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
   · Polar Checkout Link + License Key API (타로·사주·MBTI와 같은 구조)
   ========================================================= */
(function (window, document) {
  "use strict";

  const tr = (x) => (window.I18N ? window.I18N.t(x) : x);
  const trf = (x, v) => (window.I18N ? window.I18N.f(x, v) : x);
  const LC = (v) => (window.I18N ? window.I18N.L(v) : v);
  const koMode = () => !window.I18N || window.I18N.lang() === "ko";

  const CONFIG = Object.assign(
    {
      checkoutUrl: "",
      organizationId: "",
      benefitId: "",
      portalUrl: "",
      priceText: "$2.99",
      // 기간제 이용권 — 결제일(또는 Polar expires_at)부터 accessDays일
      accessDays: 30,
      priceNote: "30일 이용권 · MBTI·이상형 심화 리포트",
      productName: "이상형 심화 리포트",
      storageKey: "ceptall_pro_purchase_v1",
      previewParam: "preview",
      previewValue: "pro",
      apiBase: "https://api.polar.sh"
    },
    window.POLAR_CONFIG || {}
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

  /* ---------- 결제 기록 (Polar License Key) ---------- */
  function loadPurchase() {
    try {
      const raw = localStorage.getItem(CONFIG.storageKey);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || !(d.licenseKey || d.code)) return null;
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
  // 기간제 이용권 — 만료 시각(없으면 확인 시점 + accessDays)이 지나면 잠근다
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
    if (!rec || !(rec.licenseKey || rec.code)) return false;
    if (rec.status && rec.status !== "granted") return false;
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
  function maskCode(c) {
    if (!c) return "";
    const s = String(c);
    if (s.length <= 12) return s;
    return s.slice(0, 6) + "…" + s.slice(-4);
  }

  /* ---------- Polar 이용권 코드 검증 ---------- */
  function polarReady() {
    return !!(CONFIG.organizationId && String(CONFIG.organizationId).trim());
  }
  function polarUrl(path) {
    const base = String(CONFIG.apiBase || "https://api.polar.sh").replace(/\/+$/, "");
    return base + "/v1/customer-portal/license-keys/" + path;
  }
  function polarBody(key) {
    const body = { key: key, organization_id: String(CONFIG.organizationId).trim() };
    if (CONFIG.benefitId) body.benefit_id = String(CONFIG.benefitId).trim();
    return body;
  }
  function deviceLabel() {
    const ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
    return "ceptall web · " + (/iPhone|iPad|Android/i.test(ua) ? "mobile" : "desktop");
  }
  async function polarCall(path, body) {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
    try {
      const res = await fetch(polarUrl(path), {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctl ? ctl.signal : undefined,
        cache: "no-store",
        credentials: "omit"
      });
      const data = await res.json().catch(function () { return null; });
      return { ok: res.ok, status: res.status, data: data || {} };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  function acceptedRecord(key, activationId, data) {
    const d = data || {};
    const rec = {
      licenseKey: key,
      code: key,
      activationId: activationId || (d.activation && d.activation.id) || "",
      customerId: d.customer_id || "",
      status: d.status || "granted",
      expiresAt: d.expires_at || null,
      product: CONFIG.productName,
      at: new Date().toISOString()
    };
    // Polar가 만료 시각을 주지 않으면 확인 시점부터 accessDays일로 계산한다.
    if (!rec.expiresAt && Number(CONFIG.accessDays) > 0)
      rec.expiresAt = new Date(Date.parse(rec.at) + Number(CONFIG.accessDays) * 86400000).toISOString();
    rec.checkedAt = rec.at;
    return rec;
  }

  async function verifyLicense(rawKey) {
    const typed = String(rawKey || "").trim();
    if (!typed) return { ok: false, msg: tr("이용권 코드를 입력해 주세요.") };
    if (!polarReady())
      return {
        ok: false,
        msg: tr("Polar 연동 준비 중이에요. Organization ID가 연결되면 이용권 코드를 바로 확인할 수 있어요.")
      };

    const tries = [typed];
    const upper = typed.toUpperCase();
    if (upper !== typed) tries.push(upper);

    let notFound = false, netError = false, serverError = false;

    for (let i = 0; i < tries.length; i++) {
      let r;
      try {
        r = await polarCall("validate", polarBody(tries[i]));
      } catch (e) {
        netError = true;
        break;
      }
      if (r.ok) {
        const rec = acceptedRecord(tries[i], "", r.data);
        if (!recordValid(rec))
          return { ok: false, msg: tr("이용권 코드의 이용 기간이 끝났거나 사용이 중지됐어요. Polar 고객 포털에서 상태를 확인하거나 새 이용권을 구매해 주세요.") };
        return { ok: true, rec: rec, msg: tr("이용권 코드가 확인됐어요. 심화 리포트를 열었습니다.") };
      }
      if (r.status === 404) { notFound = true; continue; }
      if (r.status === 400)
        return { ok: false, msg: tr("이용권 코드의 사용 한도를 넘었어요. Polar 고객 포털에서 남은 사용량을 확인해 주세요.") };
      if (r.status === 422) {
        const bad = JSON.stringify((r.data && r.data.detail) || "");
        if (bad.indexOf("organization_id") >= 0)
          return { ok: false, msg: tr("Polar 설정(Organization ID)이 올바르지 않아요. 운영자가 assets/pro-config.js의 organizationId를 확인해야 합니다.") };
        return { ok: false, msg: tr("이용권 코드 형식이 맞지 않아요. 결제 메일의 코드를 그대로 복사해 붙여넣어 주세요.") };
      }
      if (r.status >= 500) { serverError = true; break; }
      notFound = true;
    }

    if (notFound && !netError && !serverError) {
      for (let i = 0; i < tries.length; i++) {
        let a;
        try {
          a = await polarCall("activate", Object.assign(polarBody(tries[i]), { label: deviceLabel() }));
        } catch (e) {
          netError = true;
          break;
        }
        if (a.ok) {
          const actId = (a.data && a.data.id) || "";
          const lk = (a.data && a.data.license_key) || a.data || {};
          const rec = acceptedRecord(tries[i], actId, lk);
          if (!recordValid(rec))
            return { ok: false, msg: tr("이용권 코드의 이용 기간이 끝났거나 사용이 중지됐어요. Polar 고객 포털에서 상태를 확인하거나 새 이용권을 구매해 주세요.") };
          return { ok: true, rec: rec, msg: tr("이용권 코드가 확인됐어요. 심화 리포트를 열었습니다.") };
        }
        if (a.status >= 500) { serverError = true; break; }
      }
    }

    if (netError) return { ok: false, msg: tr("Polar에 연결하지 못했어요. 네트워크를 확인한 뒤 다시 시도해 주세요.") };
    if (serverError) return { ok: false, msg: tr("Polar가 응답하지 않아요. 잠시 후 다시 시도해 주세요.") };
    return { ok: false, msg: tr("이용권 코드를 확인하지 못했어요. 결제 완료 메일이나 Polar 고객 포털에 있는 코드를 그대로 붙여넣어 주세요.") };
  }

  /* ---------- 페이지 로드 시 기간 · 상태 재검증 ----------
     · 저장된 만료 시각이 지났으면 네트워크 없이 바로 잠근다.
     · Polar에 다시 물어 status가 granted가 아니면 잠근다.
     · 네트워크·서버 오류에서는 결제한 사람을 잠그지 않도록 저장된 기록을 둔다.
  ------------------------------------------------ */
  async function revalidatePurchase() {
    const rec = state.purch;
    if (!rec || state.preview) return;
    const exp = recordExpiry(rec);
    if (exp !== null && exp <= Date.now()) { expirePurchase(); return; }
    if (!polarReady()) return;
    const key = rec.licenseKey || rec.code;
    let r;
    try {
      r = await polarCall("validate", polarBody(key));
    } catch (e) {
      return;
    }
    if (r.ok) {
      const d = r.data || {};
      const status = d.status || "granted";
      if (status !== "granted") { expirePurchase(); return; }
      const next = Object.assign({}, rec, {
        status: status,
        expiresAt: d.expires_at || rec.expiresAt || null,
        checkedAt: new Date().toISOString()
      });
      if (!recordValid(next)) { expirePurchase(); return; }
      savePurchase(next);
      return;
    }
    if (r.status === 404) {
      // 기기 활성화가 필요한 상품이면 validate가 404다. activate로 한 번 더 확인한다.
      let a;
      try {
        a = await polarCall("activate", Object.assign(polarBody(key), { label: deviceLabel() }));
      } catch (e) {
        return;
      }
      if (a.ok) {
        const lk = (a.data && a.data.license_key) || a.data || {};
        const next = Object.assign({}, rec, {
          status: lk.status || "granted",
          expiresAt: lk.expires_at || rec.expiresAt || null,
          checkedAt: new Date().toISOString()
        });
        if (!recordValid(next)) { expirePurchase(); return; }
        savePurchase(next);
        return;
      }
      if (a.status === 404) { expirePurchase(); return; } // 없는 코드 = 회수·삭제된 이용권
      return; // 403(활성화 한도) 등은 저장된 기록 유지
    }
    // 5xx·기타 오류는 서버 점검으로 보고 저장된 기록을 유지한다.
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
  function teaserHTML(me) {
    const deep = DEEP()[me.id];
    if (!deep) return "";
    const rows = [
      ["💗", tr("연애의 반복 패턴"), truncate(deep.rel.pattern, 60)],
      ["🔍", tr("상대가 서운해하는 지점"), truncate(deep.rel.blind, 56)],
      ["🌩", tr("갈등이 터지는 장면"), truncate(deep.rel.conflict, 52)],
      ["🗓", tr("첫 3개월 로드맵"), truncate(deep.stage[0].what, 48)],
      ["🗺", tr("맞춤 데이트 코스"), truncate(deep.budget, 40)],
      ["💞", tr("잘 맞는 이상형 TOP 3"), compatLists(me, state.axes).top.map((r) => r.short + " " + r.score).join(" · ")],
      ["✍️", tr("이번 주 연애 루틴"), truncate(deep.weekly[0], 44)]
    ];
    return '<div class="pro-blur"><div class="pro-blur-in">' +
      rows.map((r) => '<div class="pb-row"><span>' + r[0] + "</span><div><b>" + r[1] + "</b><p>" + esc(r[2]) + "</p></div></div>").join("") +
      '</div><span class="pro-blur-tag">🔒 ' + (koMode() ? esc(me.short) + " 심화 리포트는 이렇게 이어져요" : trf("{nick} · 심화 리포트는 이렇게 이어져요", { nick: esc(me.short) })) + "</span></div>";
  }

  function lockHTML() {
    const forSale = !!CONFIG.checkoutUrl;
    const feats = [
      tr("<b>내 취향의 진짜 이유</b> — 6개 축으로 보는 편한 순간과 불편한 순간"),
      tr("<b>관계 성향 심화</b> — 반복 패턴, 서운함, 갈등 장면과 화해 문장"),
      tr("<b>첫 3개월 로드맵</b> — 시기별로 무엇을 말하고 맞춰야 하는지"),
      tr("<b>맞춤 데이트 코스 2개</b> — 동선·예산·비 오는 날 대안까지"),
      tr("<b>잘 맞는 / 주의할 이상형 TOP 3</b> — 12유형 중 내 취향 기준")
    ];
    return '<div class="pro-lock">' +
      '<div class="lock-ico">🔒</div>' +
      "<h3>" + tr("이상형 심화 리포트 전체 열기") + (forSale ? " — " + esc(CONFIG.priceText) : "") + "</h3>" +
      (state.expired
        ? '<div class="pro-notice is-err" style="margin-bottom:12px"><span>⏳</span><span>' + trf("이용권 이용 기간({n}일)이 끝나 잠금 상태로 돌아갔어요. 새 이용권 코드를 입력하면 다시 열려요.", { n: esc(String(CONFIG.accessDays)) }) + '</span></div>' 
        : "") +
      '<p class="lock-desc">' + tr("지금 본 무료 결과는 유형과 기본 취향까지예요. 심화 리포트는 <b>내 응답 축까지 반영해서</b> 관계 패턴, 데이트 코스, 궁합을 더 구체적으로 봐요.") + '</p>' +
      '<ul class="pro-feats">' + feats.map((f) => '<li><span class="tick">✦</span><span>' + f + "</span></li>").join("") + "</ul>" +
      (forSale
        ? '<div class="pro-price-row"><span class="pro-price">' + esc(CONFIG.priceText) + "<small>" + esc(tr(CONFIG.priceNote)) + "</small></span></div>" +
          '<button class="pro-cta" type="button" data-pro-act="open">' + tr("심화 리포트 전체 열기") + ' · ' + esc(CONFIG.priceText) + "</button>" +
          '<div class="pro-cta-line"><button class="pro-cta is-ghost" type="button" data-pro-act="key">' + tr("이용권 코드 입력") + '</button></div>' 
        : '<div class="pro-cta-line"><button class="pro-cta" type="button" data-pro-act="key">' + tr("이용권 코드 입력하고 열기") + '</button></div>') +
      '<p class="pro-lockfoot">' +
      (forSale
        ? trf("{n}일 이용권이에요. Polar 결제 후 발급되는 이용권 코드(License Key)를 입력하면 이 브라우저에 저장돼 {n}일 동안 유지됩니다.", { n: esc(String(CONFIG.accessDays)) })
        : trf("이용권 코드(License Key)가 있으면 심화 리포트를 볼 수 있어요. 코드를 입력하면 이 브라우저에 저장돼 {n}일 동안 유지됩니다.", { n: esc(String(CONFIG.accessDays)) })) +
      "</p>" +
      "</div>" + teaserHTML(state.typeObj);
  }

  function openBarHTML() {
    if (state.preview) {
      return '<div class="pro-openbar is-preview"><span class="dot-live"></span><span>' + tr("심화 미리보기 모드예요 — 실제 결제 없이 열린 화면") + '</span>' +
        '<button class="ob-btn" type="button" data-pro-act="preview-off">' + tr("끄기") + '</button></div>';
    }
    const until = state.purch ? fmtDay(state.purch.expiresAt) : "";
    return '<div class="pro-openbar"><span class="dot-live"></span><span>' + tr("심화 리포트 열림 · 이용권 코드") + ' ' +
      maskCode((state.purch && (state.purch.licenseKey || state.purch.code)) || "") + (until ? trf(" · {d}까지", { d: until }) : "") + "</span>" +
      '<button class="ob-btn" type="button" data-pro-act="key">' + tr("이용권 코드 변경") + '</button></div>';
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
        if (act === "open") openSheet("pay");
        else if (act === "key") openSheet("key");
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
    animateMeters(host);
    sync();
  }

  function rerender() {
    if (state.id) attachIdeal(state.id, state.axesFromQuiz);
  }

  /* =========================================================
     결제 / 이용권 시트
     ========================================================= */
  let modalEl = null;
  let lastTriggerBottom = 0;

  function embedMode() {
    return !!(window.parent && window.parent !== window);
  }
  function trackTrigger(e) {
    const t = e.target && e.target.closest
      ? e.target.closest("[data-pro-act],[data-pro-pay],[data-pro-activate],[data-pro-close]")
      : null;
    if (!t) return;
    const r = t.getBoundingClientRect();
    lastTriggerBottom = Math.round(r.bottom + (window.pageYOffset || 0));
  }

  function buildSheet(kind, notice) {
    const isPay = kind === "pay";
    const noLink = !CONFIG.checkoutUrl;
    return '<div class="pm-bg" data-pro-close="1"></div>' +
      '<div class="pm-sheet" role="dialog" aria-modal="true" aria-label="' + tr("심화 리포트 열기") + '">' +
      '<div class="pm-grab"></div>' +
      '<div class="pm-head"><h3>' + (isPay ? tr("심화 리포트 열기") : tr("이용권 코드 입력")) + "</h3>" +
      '<button class="pm-x" type="button" data-pro-close="1" aria-label="' + tr("닫기") + '">✕</button></div>' +
      '<p class="pm-desc">' +
      (isPay
        ? trf("결제 1건으로 ceptall 심화 리포트가 {n}일 동안 열려요. Polar 결제창에서 결제를 마치면 이용권 코드(License Key)가 메일과 Polar 고객 포털에 발급되고, 그 코드를 아래에 입력하면 이 브라우저에 저장돼 다음에도 열려요.", { n: esc(String(CONFIG.accessDays)) })
        : trf("Polar 결제를 마치면 이용권 코드(License Key)가 결제 메일과 고객 포털에 발급돼요. 받은 코드를 그대로 붙여넣으면 확인 후 잠금이 풀리고, 한 번 확인된 코드는 이 브라우저에 저장돼 {n}일 동안 열려 있어요.", { n: esc(String(CONFIG.accessDays)) })) +
      "</p>" +
      (isPay
        ? '<div class="pro-box"><div class="bx-t"><b>' + esc(tr(CONFIG.productName)) + "</b><span>" + esc(CONFIG.priceText) + "</span></div>" +
          "<p>" + esc(tr(CONFIG.priceNote)) + "<br>" + tr("결제는 Polar(Polar Software, Inc.) 보안 결제창에서 이뤄지고, 카드 정보는 이 사이트에 저장되지 않아요.") + "</p></div>"
        : "") +
      (notice ? '<div class="pro-notice ' + (notice.tone === "err" ? "is-err" : notice.tone === "ok" ? "is-ok" : "") + '" data-live="1">' +
        "<span>" + (notice.tone === "err" ? "⚠️" : notice.tone === "ok" ? "✅" : "ℹ️") + "</span><span>" + esc(notice.msg) + "</span></div>" : "") +
      (isPay
        ? '<button class="pro-cta' + (noLink ? " is-off" : "") + '" type="button" data-pro-pay="1">' +
          (noLink ? tr("Polar 연동 준비 중") : tr("Polar 결제창 열기") + " · " + esc(CONFIG.priceText)) + "</button>" +
          (noLink
            ? '<div class="pro-notice" style="margin-top:10px"><span>🛠</span><span>' + tr("결제 링크가 아직 연결되지 않았어요. 이용권 코드(License Key)가 있으면 아래에 입력해 주세요.") + '</span></div>' 
            : "") +
          '<hr class="pro-hr" />'
        : "") +
      '<div class="pro-form">' +
      '<label for="pro-key">' + tr("이용권 코드 (License Key)") + '</label>' +
      '<input id="pro-key" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + tr("예: CEPTALL-1C285B2D-6CE6-4BC7-B8BE-ADB6A7E304DA") + '" />' +
      '<button class="pro-cta" type="button" data-pro-activate="1">' + tr("이용권 코드 확인하고 열기") + '</button>' +
      "</div>" +
      (CONFIG.portalUrl
        ? '<p class="pro-fineprint" style="margin-top:2px"><a href="' + esc(CONFIG.portalUrl) + '" target="_blank" rel="noopener" style="color:#b23f58;font-weight:700">' + tr("Polar 고객 포털에서 내 이용권 코드 찾기") + '</a></p>'
        : "") +
      '<p class="pro-fineprint">' + tr("· 코드 확인은 Polar의 고객용 공개 License Key API로 처리하며, 인증 토큰은 페이지에 들어가지 않아요. 확인된 기록은 이 브라우저에만 저장돼요.") + '<br>' +
      tr("· 코드가 보이지 않으면 결제 완료 메일에 온 링크나 Polar 고객 포털에서도 같은 코드를 볼 수 있어요.") + "</p>" +
      "</div>";
  }

  function openSheet(kind, notice) {
    if (!modalEl) return;
    modalEl.innerHTML = buildSheet(kind === "key" ? "key" : "pay", notice);
    if (embedMode()) {
      const docH = (document.body && document.body.scrollHeight) || 0;
      const top = docH > 700 ? Math.min(lastTriggerBottom, docH - 640) : lastTriggerBottom;
      modalEl.style.top = Math.max(0, top) + "px";
      modalEl.classList.add("is-anchored");
    } else {
      modalEl.style.top = "";
      modalEl.classList.remove("is-anchored");
    }
    modalEl.classList.add("on");
    bindSheet();
    sync();
    const inp = modalEl.querySelector("#pro-key");
    if (kind === "key" && inp) setTimeout(() => inp.focus(), 260);
  }

  function closeSheet() {
    if (!modalEl) return;
    modalEl.classList.remove("on");
    modalEl.classList.remove("is-anchored");
    modalEl.style.top = "";
    modalEl.innerHTML = "";
    sync();
  }

  function liveNotice(tone, msg) {
    if (!modalEl) return;
    let live = modalEl.querySelector(".pro-notice[data-live]");
    if (!live) {
      const form = modalEl.querySelector(".pro-form");
      if (!form) return;
      live = document.createElement("div");
      live.setAttribute("data-live", "1");
      form.insertBefore(live, form.firstChild);
    }
    live.className = "pro-notice" + (tone === "err" ? " is-err" : tone === "ok" ? " is-ok" : "");
    live.innerHTML = "<span>" + (tone === "err" ? "⚠️" : tone === "ok" ? "✅" : "ℹ️") + "</span><span>" + esc(msg) + "</span>";
    sync();
  }

  function bindSheet() {
    Array.prototype.forEach.call(modalEl.querySelectorAll("[data-pro-close]"), function (el) {
      el.addEventListener("click", closeSheet);
    });

    const pay = modalEl.querySelector("[data-pro-pay]");
    if (pay)
      pay.addEventListener("click", function () {
        if (!CONFIG.checkoutUrl) {
          const inp = modalEl.querySelector("#pro-key");
          if (inp) inp.focus();
          liveNotice("", tr("Polar 결제 링크 연동 준비 중이에요. 링크가 연결되면 이 버튼에서 바로 Polar 결제창이 열립니다. 지금은 이용권 코드 입력이나 미리보기로 심화 화면을 확인할 수 있어요."));
          toast(tr("Polar 연동 준비 중이에요"));
          return;
        }
        startCheckout();
      });

    const act = modalEl.querySelector("[data-pro-activate]");
    if (act)
      act.addEventListener("click", async function () {
        if (state.busy) return;
        const inp = modalEl.querySelector("#pro-key");
        const code = inp ? inp.value : "";
        state.busy = true;
        const label = act.textContent;
        act.disabled = true;
        act.textContent = tr("이용권 코드 확인 중…");
        let res;
        try {
          res = await verifyLicense(code);
        } catch (e) {
          res = { ok: false, msg: tr("이용권 코드를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.") };
        }
        state.busy = false;
        act.disabled = false;
        act.textContent = label;
        if (res.ok) {
          if (res.rec) savePurchase(res.rec);
          closeSheet();
          rerender();
          toast(tr("이용권 코드가 확인됐어요 · 심화 리포트를 열었어요"));
        } else {
          liveNotice("err", res.msg || tr("확인하지 못했어요."));
        }
      });

    const inp = modalEl.querySelector("#pro-key");
    if (inp)
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          const b = modalEl.querySelector("[data-pro-activate]");
          if (b) b.click();
        }
      });
  }

  function startCheckout() {
    const url = CONFIG.checkoutUrl;
    if (!url) return false;
    const inFrame = !!(window.parent && window.parent !== window);
    if (!inFrame) {
      try { location.href = url; } catch (e) { window.top.location.href = url; }
      return true;
    }
    try {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return true;
    } catch (e) {}
    try { window.top.location.href = url; } catch (err) { location.href = url; }
    return true;
  }

  async function checkReturnParams() {
    let params;
    try { params = new URLSearchParams(location.search); } catch (e) { return; }
    const licKey = params.get("license_key") || params.get("licenseKey") || params.get("licensekey") || "";
    const checkoutId = params.get("checkout_id") || params.get("checkoutId") || "";
    if (!licKey && !checkoutId) return;

    try {
      const u = new URL(location.href);
      ["license_key", "licenseKey", "licensekey", "checkout_id", "checkoutId", "session_id"].forEach(function (k) {
        u.searchParams.delete(k);
      });
      history.replaceState({}, "", u.pathname + u.search + u.hash);
    } catch (e) {}

    if (licKey) {
      openSheet("key", { tone: "", msg: tr("결제 후 받은 이용권 코드를 확인하고 있어요…") });
      const res = await verifyLicense(licKey);
      if (res.ok) {
        if (res.rec) savePurchase(res.rec);
        closeSheet();
        rerender();
        toast(tr("이용권 코드가 확인됐어요 · 심화 리포트를 열었어요"));
      } else {
        liveNotice("err", res.msg);
        const inp = modalEl && modalEl.querySelector("#pro-key");
        if (inp) inp.value = licKey;
      }
      return;
    }

    openSheet("key", {
      tone: "",
      msg: tr("Polar 결제 후 돌아왔어요. 결제 완료 메일이나 Polar 고객 포털의 이용권 코드(License Key)를 붙여넣으면 심화 리포트가 열려요.")
    });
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
        closeSheet();
        if (state.id) rerender();
      });
    }
    state.preview = state.preview || previewFromUrl();
    state.purch = loadPurchase();

    // 기간제 검증 — 만료됐거나 Polar에서 granted가 아니면 잠금 화면으로 되돌린다
    if (state.purch) {
      const exp = recordExpiry(state.purch);
      if (exp !== null && exp <= Date.now()) {
        expirePurchase();
        rerender();
      } else {
        revalidatePurchase().then(function () { rerender(); });
      }
    }

    modalEl = document.createElement("div");
    modalEl.className = "pro-modal";
    document.body.appendChild(modalEl);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modalEl && modalEl.classList.contains("on")) closeSheet();
    });
    document.addEventListener("click", trackTrigger, true);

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

    checkReturnParams();
  }

  window.ProIdeal = {
    attach: attachIdeal,
    isUnlocked: isUnlocked,
    openSheet: openSheet,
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
