// js/app.js
// Маршрутизация, рендер уроков, прогресс (localStorage), запуск и проверка заданий.
(function () {
  "use strict";

  const PROGRESS_KEY = "pycourse.progress.v1";
  const state = { manifest: null, current: null };
  let progress = {};

  function loadProgress() {
    try {
      progress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
    } catch (e) {
      progress = {};
    }
  }
  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (e) {
      /* localStorage может быть недоступен — курс продолжает работать */
    }
  }
  function isLessonDone(id) {
    return !!progress["lesson:" + id];
  }
  function markLessonDone(id) {
    progress["lesson:" + id] = true;
    saveProgress();
  }
  function markExercisePassed(lessonId, exId) {
    progress["ex:" + lessonId + ":" + exId] = true;
    saveProgress();
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function updateProgressUI() {
    if (!state.manifest) return;
    const total = state.manifest.modules.length;
    const done = state.manifest.modules.filter((m) => isLessonDone(m.id)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const fill = document.getElementById("progressFill");
    const text = document.getElementById("progressText");
    if (fill) fill.style.width = pct + "%";
    if (text) text.textContent = pct + "%";
    document.querySelectorAll(".toc-item").forEach((a) => {
      a.classList.toggle("done", isLessonDone(a.dataset.id));
    });
  }

  function renderSidebar() {
    const nav = document.getElementById("toc");
    if (!nav) return;
    nav.innerHTML = "";
    state.manifest.modules.forEach((m, idx) => {
      const a = document.createElement("a");
      a.href = "#/" + m.id;
      a.className = "toc-item";
      a.dataset.id = m.id;
      const num = el("span", "toc-num", String(idx).padStart(2, "0"));
      const t = el("span", "toc-title", m.title);
      a.appendChild(num);
      a.appendChild(t);
      if (isLessonDone(m.id)) a.classList.add("done");
      nav.appendChild(a);
    });
  }

  function currentIdFromHash() {
    const m = location.hash.match(/^#\/(.+)$/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function markActive(id) {
    document.querySelectorAll(".toc-item").forEach((a) => {
      a.classList.toggle("active", a.dataset.id === id);
    });
  }

  async function route() {
    if (!state.manifest) return;
    const id = currentIdFromHash();
    const mod =
      state.manifest.modules.find((m) => m.id === id) ||
      state.manifest.modules[0];
    const path = "content/" + mod.lessons[0];
    const main = document.getElementById("lesson");
    try {
      const res = await fetch(path, { cache: "no-cache" });
      if (!res.ok) throw new Error("не найден файл урока " + path);
      const lesson = await res.json();
      state.current = { mod: mod, lesson: lesson };
      renderLesson(mod, lesson);
      markActive(mod.id);
      updateProgressUI();
      window.scrollTo(0, 0);
      document.body.classList.remove("menu-open");
    } catch (e) {
      if (!main) return;
      main.innerHTML = "";
      main.appendChild(
        el("p", "error", "Не удалось открыть урок: " + e.message)
      );
    }
  }

  function renderLesson(mod, lesson) {
    const main = document.getElementById("lesson");
    if (!main) return;
    main.innerHTML = "";
    main.appendChild(el("h1", "lesson-title", lesson.title || mod.title));

    const theory = el("div", "theory");
    theory.innerHTML = lesson.theoryHtml || "";
    main.appendChild(theory);

    (lesson.examples || []).forEach((ex, i) =>
      main.appendChild(renderExample(mod, ex, i))
    );
    (lesson.exercises || []).forEach((ex, i) =>
      main.appendChild(renderExercise(mod, ex, i))
    );

    main.appendChild(renderLessonFooter(mod));
  }

  function renderExample(mod, ex, i) {
    const card = el("section", "card example");
    card.appendChild(el("h3", "card-title", ex.title || "Пример " + (i + 1)));
    const pre = el("pre", "code");
    pre.appendChild(el("code", null, ex.code || ""));
    card.appendChild(pre);
    if (ex.note) card.appendChild(el("p", "note", ex.note));

    if (ex.runnable === false) {
      const info = el("div", "btn-row");
      info.appendChild(
        el(
          "span",
          "status",
          "Пример для локального запуска" +
            (ex.requires ? ": " + ex.requires : "")
        )
      );
      card.appendChild(info);
      return card;
    }

    const runBtn = el("button", "btn", "▶ Запустить");
    const status = el("span", "status");
    const out = el("pre", "output");
    runBtn.addEventListener("click", () =>
      runAndShow(ex.code || "", out, status, runBtn)
    );

    const bar = el("div", "btn-row");
    bar.appendChild(runBtn);
    bar.appendChild(status);
    card.appendChild(bar);
    card.appendChild(out);
    return card;
  }

  function renderExercise(mod, ex, i) {
    const card = el("section", "card exercise");
    card.appendChild(el("h3", "card-title", "Задание " + (i + 1)));

    const prompt = el("div", "prompt");
    prompt.innerHTML = ex.prompt || "";
    card.appendChild(prompt);

    const ta = document.createElement("textarea");
    ta.className = "editor";
    ta.spellcheck = false;
    ta.rows = 8;
    ta.setAttribute("autocapitalize", "off");
    ta.setAttribute("autocorrect", "off");
    ta.value = ex.starterCode || "";
    card.appendChild(ta);

    const runBtn = el("button", "btn ghost", "▶ Запустить");
    const checkBtn = el("button", "btn", "✓ Проверить");
    const solBtn = el("button", "btn ghost", "Показать решение");
    const status = el("span", "status");
    const out = el("pre", "output");

    const sol = el("div", "solution hidden");
    sol.appendChild(el("h4", null, "Эталонное решение"));
    const sPre = el("pre", "code");
    sPre.appendChild(el("code", null, ex.reference || ""));
    sol.appendChild(sPre);
    if (ex.explanation) sol.appendChild(el("p", "note", ex.explanation));

    runBtn.addEventListener("click", () =>
      runAndShow(ta.value, out, status, runBtn)
    );
    checkBtn.addEventListener("click", () =>
      checkExercise(mod, ex, ta, out, status, checkBtn)
    );
    solBtn.addEventListener("click", () => sol.classList.toggle("hidden"));

    const bar = el("div", "btn-row");
    bar.appendChild(runBtn);
    bar.appendChild(checkBtn);
    bar.appendChild(solBtn);
    bar.appendChild(status);
    card.appendChild(bar);
    card.appendChild(out);
    card.appendChild(sol);
    return card;
  }

  async function ensurePy(status) {
    if (window.CourseRuntime.ready) return;
    if (status)
      status.textContent = "Загрузка Python… (первый запуск может занять время)";
    await window.CourseRuntime.load();
    if (status) status.textContent = "";
  }

  async function runAndShow(code, out, status, btn) {
    if (btn) btn.disabled = true;
    out.textContent = "";
    out.className = "output";
    try {
      await ensurePy(status);
      if (status) status.textContent = "Выполняется…";
      const r = await window.CourseRuntime.run(code);
      if (status) status.textContent = "";
      let text = "";
      if (r.stdout) text += r.stdout;
      if (r.stderr) text += (text ? "\n" : "") + r.stderr;
      if (r.error) text += (text ? "\n" : "") + "Ошибка: " + r.error;
      out.textContent = text || "(нет вывода)";
      out.className = "output" + (r.error ? " fail" : "");
    } catch (e) {
      if (status) status.textContent = "";
      out.textContent = "Ошибка: " + (e && e.message ? e.message : e);
      out.className = "output fail";
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function checkExercise(mod, ex, ta, out, status, btn) {
    if (btn) btn.disabled = true;
    out.textContent = "";
    out.className = "output";
    try {
      await ensurePy(status);
      if (status) status.textContent = "Проверка…";
      const r = await window.CourseRuntime.check(ex, ta.value);
      if (status) status.textContent = "";
      out.textContent = r.detail || (r.pass ? "Верно." : "Неверно.");
      out.className = "output " + (r.pass ? "pass" : "fail");
      if (r.pass) {
        markExercisePassed(mod.id, ex.id);
        updateProgressUI();
      }
    } catch (e) {
      if (status) status.textContent = "";
      out.textContent = "Ошибка проверки: " + (e && e.message ? e.message : e);
      out.className = "output fail";
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function renderLessonFooter(mod) {
    const footer = el("div", "lesson-footer");
    const doneBtn = el(
      "button",
      "btn",
      isLessonDone(mod.id) ? "✓ Урок пройден" : "Отметить урок пройденным"
    );
    if (isLessonDone(mod.id)) doneBtn.classList.add("done");
    doneBtn.addEventListener("click", () => {
      markLessonDone(mod.id);
      updateProgressUI();
      doneBtn.textContent = "✓ Урок пройден";
      doneBtn.classList.add("done");
    });
    footer.appendChild(doneBtn);

    const idx = state.manifest.modules.findIndex((m) => m.id === mod.id);
    const prev = state.manifest.modules[idx - 1];
    const next = state.manifest.modules[idx + 1];
    if (prev) {
      const a = el("a", "btn ghost", "← " + prev.title);
      a.href = "#/" + prev.id;
      footer.appendChild(a);
    }
    if (next) {
      const a = el("a", "btn ghost", next.title + " →");
      a.href = "#/" + next.id;
      footer.appendChild(a);
    }
    return footer;
  }

  function init() {
    loadProgress();
    const menuBtn = document.getElementById("menuBtn");
    if (menuBtn)
      menuBtn.addEventListener("click", () =>
        document.body.classList.toggle("menu-open")
      );

    fetch("content/manifest.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw new Error("manifest HTTP " + r.status);
        return r.json();
      })
      .then((m) => {
        state.manifest = m;
        renderSidebar();
        updateProgressUI();
        window.addEventListener("hashchange", route);
        route();
      })
      .catch((e) => {
        const main = document.getElementById("lesson");
        if (main)
          main.innerHTML =
            '<p class="error">Не удалось загрузить курс: ' +
            (e && e.message ? e.message : e) +
            "</p>";
      });

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () =>
        navigator.serviceWorker.register("sw.js").catch(() => {})
      );
    }
  }

  window.CourseUI = {
    mount: function () {
      init();
    },
    renderLesson: renderLesson,
    markProgress: function (key, value) {
      progress[key] = value;
      saveProgress();
      updateProgressUI();
    },
  };

  document.addEventListener("DOMContentLoaded", init);
})();
