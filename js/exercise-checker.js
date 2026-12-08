// js/exercise-checker.js
// Проверка заданий: сравнение stdout или выполнение Python-тестов.
(function () {
  "use strict";

  function normalize(text) {
    return String(text == null ? "" : text)
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/\n+$/g, "")
      .trim();
  }

  async function check(exercise, code) {
    const source =
      code && String(code).trim() ? String(code) : exercise.starterCode || "";

    if (exercise.checkType === "stdout") {
      const r = await window.CourseRuntime.run(source);
      if (r.error) {
        return { pass: false, detail: "Ошибка выполнения:\n" + r.error };
      }
      const got = normalize(r.stdout);
      const want = normalize(exercise.expected);
      if (got === want) {
        return { pass: true, detail: "Вывод совпал с ожидаемым." };
      }
      return {
        pass: false,
        detail:
          "Ожидалось:\n" +
          (exercise.expected || "") +
          "\n\nПолучено:\n" +
          (r.stdout || "(пусто)"),
      };
    }

    // checkType === "tests"
    const combined =
      source + "\n\n# --- автотесты ---\n" + (exercise.tests || "");
    const r = await window.CourseRuntime.run(combined);
    if (r.error) {
      return { pass: false, detail: "Тесты не прошли:\n" + r.error };
    }
    return { pass: true, detail: "Все проверки пройдены." };
  }

  window.CourseRuntime = Object.assign(window.CourseRuntime || {}, {
    check: check,
  });
})();
