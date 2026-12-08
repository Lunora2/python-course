// js/pyodide-runner.js
// Запускает Pyodide в Web Worker с таймаутом-терминацией (защита от вечных циклов).
(function () {
  "use strict";

  const WORKER_URL = "js/pyodide-worker.js";
  const RUN_TIMEOUT_MS = 12000;
  const LOAD_TIMEOUT_MS = 90000;

  let worker = null;
  let seq = 0;
  const pending = new Map();

  function disposeWorker() {
    if (worker) {
      try {
        worker.terminate();
      } catch (e) {
        /* ignore */
      }
      worker = null;
    }
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error("Worker был перезапущен."));
    }
    pending.clear();
  }

  function ensureWorker() {
    if (worker) return worker;
    worker = new Worker(WORKER_URL, { type: "module" });
    worker.onmessage = (event) => {
      const data = event.data || {};
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      clearTimeout(entry.timer);
      entry.resolve(data);
    };
    worker.onerror = (event) => {
      const message =
        (event && event.message) || "Ошибка загрузки Python-воркера.";
      disposeWorker();
      lastWorkerError = message;
    };
    return worker;
  }

  let lastWorkerError = null;

  function run(code, timeoutMs) {
    return new Promise((resolve, reject) => {
      const w = ensureWorker();
      const id = ++seq;
      const limit = timeoutMs || RUN_TIMEOUT_MS;
      const timer = setTimeout(() => {
        pending.delete(id);
        disposeWorker();
        resolve({
          stdout: "",
          stderr: "",
          error:
            "Превышено время выполнения (" +
            Math.round(limit / 1000) +
            " с). Возможно, бесконечный цикл. Воркер перезапущен.",
          result: undefined,
        });
      }, limit);
      pending.set(id, { resolve: resolve, reject: reject, timer: timer });
      try {
        w.postMessage({ id: id, code: code });
      } catch (e) {
        clearTimeout(timer);
        pending.delete(id);
        reject(e);
      }
    });
  }

  async function load() {
    lastWorkerError = null;
    const r = await run("pass", LOAD_TIMEOUT_MS);
    if (lastWorkerError) throw new Error(lastWorkerError);
    if (r.error && !/Превышено время/.test(r.error)) {
      throw new Error(r.error);
    }
  }

  window.CourseRuntime = {
    get ready() {
      return !!worker;
    },
    load: load,
    run: run,
    reset: function () {
      disposeWorker();
    },
  };
})();
