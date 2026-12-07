/* =========================================================
   이상형 도감 — app
   ========================================================= */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const state = { idx: 0, answers: new Array(QUESTIONS.length).fill(null), type: null, axes: null };
  const LETTERS = ["A", "B", "C", "D"];
  const KEY = "idealtype.v2";

  /* ---------- axis maths ---------- */
  const axisMax = {};
  AXES.forEach((a) => (axisMax[a.key] = 0));
  QUESTIONS.forEach((q) => {
    AXES.forEach((a) => {
      axisMax[a.key] += Math.max(...q.a.map((op) => op.s[a.key] || 0));
    });
  });

  function myAxes() {
    const s = {};
    AXES.forEach((a) => (s[a.key] = 0));
    state.answers.forEach((ai, qi) => {
      if (ai == null) return;
      const sc = QUESTIONS[qi].a[ai].s;
      AXES.forEach((a) => (s[a.key] = (s[a.key] || 0) + (sc[a.key] || 0)));
    });
    const out = {};
    AXES.forEach((a) => {
      out[a.key] = Math.round(Math.min(100, (s[a.key] / (axisMax[a.key] || 1)) * 100));
    });
    return out;
  }

  function pickType(axes) {
    let best = null,
      bestD = Infinity;
    TYPES.forEach((t) => {
      let d = 0;
      AXES.forEach((a) => {
        const diff = (axes[a.key] || 0) - (t.p[a.key] || 0) * 10;
        d += diff * diff;
      });
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    });
    const sim = Math.max(0, 1 - Math.sqrt(bestD) / 640);
    return { type: best, match: Math.round(74 + sim * 24) };
  }

  /* ---------- share ---------- */
  function toast(msg) {
    let el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("on"), 2000);
  }

  function shareText(t) {
    return `나의 이상형은 「${t.name}」\n${t.tagline}\n\n10개의 질문으로 알아보는 연애 취향 테스트 · 이상형 도감`;
  }

  async function shareResult() {
    const t = state.type;
    if (!t) return;
    const url = location.origin + location.pathname + "?type=" + t.id;
    const data = { title: "이상형 도감", text: shareText(t), url };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
    }
    copy(url);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast("링크를 복사했어요");
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        toast("링크를 복사했어요");
      } catch (err) {
        toast("복사가 안 돼요. 주소창의 링크를 복사해 주세요");
      }
      ta.remove();
    }
  }

  /* ---------- screens ---------- */
  function show(name) {
    $$(".screen").forEach((s) => s.classList.add("hidden"));
    const el = $("#screen-" + name);
    el.classList.remove("hidden");
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  /* ---------- intro ---------- */
  function renderStrip() {
    const strip = $("#strip");
    strip.innerHTML = TYPES.map((t) => {
      const art = Illust.charArt(Object.assign({ crop: true }, t.art));
      return `<div class="mini-type"><div class="face">${art}</div><b>${t.short}</b></div>`;
    }).join("");
  }

  /* ---------- quiz ---------- */
  function renderQuiz() {
    const q = QUESTIONS[state.idx];
    const pct = Math.round(((state.idx + 0.4) / QUESTIONS.length) * 100);
    $("#quiz-progress").style.width = pct + "%";
    $("#quiz-count").textContent = `${state.idx + 1} / ${QUESTIONS.length}`;
    $("#quiz-back").disabled = state.idx === 0;
    $("#quiz-card").innerHTML = `
      <div class="q-no">QUESTION ${String(state.idx + 1).padStart(2, "0")}</div>
      <h2 class="q-title">${q.q}</h2>
      <div class="opts">
        ${q.a
          .map(
            (op, i) => `<button class="opt" data-i="${i}" type="button">
              <span class="k">${LETTERS[i]}</span><span>${op.t}</span>
            </button>`
          )
          .join("")}
      </div>`;
    $$("#quiz-card .opt").forEach((b) => b.addEventListener("click", () => choose(+b.dataset.i, b)));
  }

  function choose(i, btn) {
    if (state.locked) return;
    state.locked = true;
    state.answers[state.idx] = i;
    btn.classList.add("on");
    $$("#quiz-card .opt").forEach((b) => b !== btn && b.classList.add("dim"));
    setTimeout(() => {
      state.locked = false;
      if (state.idx < QUESTIONS.length - 1) {
        state.idx++;
        renderQuiz();
      } else {
        finish();
      }
    }, 260);
  }

  function finish() {
    const axes = myAxes();
    const { type, match } = pickType(axes);
    state.axes = axes;
    state.axesFromQuiz = axes;
    state.match = match;
    state.type = type;
    try {
      localStorage.setItem(KEY, JSON.stringify({ answers: state.answers, at: Date.now() }));
    } catch (e) {}
    history.replaceState(null, "", "?type=" + type.id);
    renderResult();
    show("result");
  }

  /* ---------- result ---------- */
  function renderResult() {
    const t = state.type;
    const axes = state.axes || Object.fromEntries(AXES.map((a) => [a.key, t.p[a.key] * 10]));
    const match = state.match || 88;

    $("#result-hero").innerHTML = Illust.charArt(t.art);
    $("#result-content").innerHTML = `
      <div class="result-label">YOUR IDEAL TYPE</div>
      <h2 class="result-name">${t.name}</h2>
      <p class="result-tag">${t.tagline}</p>
      <div class="chips">${t.kws.map((k) => `<span class="chip">${k}</span>`).join("")}</div>

      <div class="match">
        <div><b>${match}%</b><span>취향 일치도</span></div>
        <div class="track"><i style="width:${match}%"></i></div>
      </div>

      <div class="card">
        <h3><span class="ico">💬</span>이런 사람이에요</h3>
        ${t.desc.map((p) => `<p>${p}</p>`).join("")}
      </div>

      <div class="card">
        <h3><span class="ico">💗</span>연애 케미 포인트</h3>
        <ul class="list">
          ${t.chemi
            .map(
              (c) => `<li><span class="n">·</span><div><b>${c.b}</b><br>${c.t}</div></li>`
            )
            .join("")}
        </ul>
      </div>

      <div class="card">
        <h3><span class="ico">🗺️</span>추천 데이트 코스</h3>
        <ul class="list">
          ${t.dates
            .map(
              (d) => `<li><span class="n">${d.i}</span><div><b>${d.t}</b><br>${d.d}</div></li>`
            )
            .join("")}
        </ul>
      </div>

      <div class="card">
        <h3><span class="ico">✨</span>찰떡궁합 MBTI</h3>
        <div class="mbti-box">
          <div class="badge">${t.mbti}</div>
          <p>${t.mbtiWhy}</p>
        </div>
      </div>

      <div class="card">
        <h3><span class="ico">📊</span>나의 연애 취향 밸런스</h3>
        <div class="axes">
          ${AXES.map(
            (a) => `<div class="axis"><span>${a.label}</span>
              <div class="bar"><i data-w="${axes[a.key]}"></i></div><em>${axes[a.key]}</em></div>`
          ).join("")}
        </div>
      </div>

      <div class="share">
        <p>친구에게 내 이상형 유형을 알려주세요</p>
        <div class="btn-row">
          <button class="btn btn-primary" id="share-btn" type="button">결과 공유하기</button>
          <button class="btn btn-soft" id="copy-btn" type="button">링크 복사</button>
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button class="btn btn-ghost" id="again-btn" type="button">다시 테스트하기</button>
          <button class="btn btn-ghost" id="types-btn" type="button">12유형 전체 보기</button>
        </div>
      </div>

      <!-- 유료 심화 리포트 (assets/pro.js) -->
      <div id="ideal-pro"></div>
    `;
    // animate bars
    requestAnimationFrame(() => {
      $$("#result-content .axis i").forEach((i) => (i.style.width = (i.dataset.w || 0) + "%"));
      const mi = $("#result-content .match .track i");
      if (mi) mi.style.width = match + "%";
    });
    $("#share-btn").addEventListener("click", shareResult);
    $("#copy-btn").addEventListener("click", () =>
      copy(location.origin + location.pathname + "?type=" + t.id)
    );
    $("#again-btn").addEventListener("click", () => start());
    $("#types-btn").addEventListener("click", openSheet);

    // 유료 심화 리포트 붙이기 (assets/pro.js)
    if (window.Pro && typeof window.Pro.attachIdeal === "function") {
      window.Pro.attachIdeal(t.id, state.axesFromQuiz || null);
    }
  }

  /* ---------- type sheet ---------- */
  function openSheet() {
    const wrap = $("#sheet");
    wrap.classList.add("on");
    document.body.style.overflow = "hidden";
  }
  function closeSheet() {
    $("#sheet").classList.remove("on");
    document.body.style.overflow = "";
  }
  function renderSheet() {
    $("#type-grid").innerHTML = TYPES.map(
      (t) => `<button class="type-cell" data-id="${t.id}" type="button">
        <div class="face">${Illust.charArt(Object.assign({ crop: true }, t.art))}</div>
        <div><b>${t.name}</b><span>${t.mbti}</span></div>
      </button>`
    ).join("");
    $$("#type-grid .type-cell").forEach((b) =>
      b.addEventListener("click", () => {
        const t = TYPES.find((x) => x.id === b.dataset.id);
        state.type = t;
        state.axes = Object.fromEntries(AXES.map((a) => [a.key, t.p[a.key] * 10]));
        state.axesFromQuiz = null;
        state.match = 0;
        closeSheet();
        renderResult();
        show("result");
        history.replaceState(null, "", "?type=" + t.id);
      })
    );
  }

  /* ---------- start / restore ---------- */
  function start() {
    state.idx = 0;
    state.axesFromQuiz = null;
    state.answers = new Array(QUESTIONS.length).fill(null);
    state.type = null;
    state.axes = null;
    history.replaceState(null, "", location.pathname);
    show("quiz");
    renderQuiz();
  }

  function restore() {
    state.axesFromQuiz = null;
    const id = new URLSearchParams(location.search).get("type");
    if (!id) return;
    const t = TYPES.find((x) => x.id === id);
    if (!t) return;
    state.type = t;
    state.axes = Object.fromEntries(AXES.map((a) => [a.key, t.p[a.key] * 10]));
    state.match = 0;
    renderResult();
    show("result");
  }

  /* ---------- boot ---------- */
  function boot() {
    const heroes = [TYPES[4], TYPES[0], TYPES[7]];
    const stage = $("#hero-stage");
    if (stage)
      stage.innerHTML = heroes
        .map((t, i) => `<div class="hc ${["a", "b", "c"][i]}">${Illust.charArt(Object.assign({ crop: true }, t.art))}</div>`)
        .join("");
    renderStrip();
    renderSheet();
    $("#start-btn").addEventListener("click", start);
    $("#quiz-back").addEventListener("click", () => {
      if (state.idx > 0) {
        state.idx--;
        renderQuiz();
      }
    });
    $("#sheet-bg").addEventListener("click", closeSheet);
    $("#sheet-close").addEventListener("click", closeSheet);

    if (new URLSearchParams(location.search).get("type")) restore();
    else show("intro");

    // 같은 기간에 테스트한 기록이 있으면 알려주기
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && saved.answers && !state.type) {
        const note = $("#resume-note");
        if (note) note.style.display = "block";
      }
    } catch (e) {}
  }

  document.addEventListener("DOMContentLoaded", boot);

  /* 운영자 검수 · 심화 리포트 연동용 공개 핸들 */
  window.IdealLab = {
    demo(id) {
      const t = TYPES.find((x) => x.id === id) || TYPES[0];
      state.type = t;
      state.axesFromQuiz = null;
      state.axes = Object.fromEntries(AXES.map((a) => [a.key, t.p[a.key] * 10]));
      state.match = 0;
      renderResult();
      show("result");
    },
    start,
    axes() {
      return state.axesFromQuiz;
    }
  };
})();
