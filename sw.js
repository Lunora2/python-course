// sw.js — офлайн-кэш + network-first, чтобы онлайн всегда было свежее.
//
// Стратегия:
//   * свой origin (HTML/JS/CSS/JSON уроков) -> network-first: берём с сервера,
//     кладём в кэш; если сети нет — отдаём из кэша. Значит любое изменение на
//     сервере видно при следующей загрузке, без ручной синхронизации.
//   * ядро Pyodide с CDN -> cache-first (URL версионирован и неизменяем).
const CACHE = "pycourse-v3";

const PYODIDE_ROOT = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

const SHELL = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./js/pyodide-runner.js",
  "./js/exercise-checker.js",
  "./js/pyodide-worker.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
];

const PRECACHE = [
  "./content/fastapi-1/fastapi-1.json",
  "./content/fastapi-2/fastapi-2.json",
  "./content/fastapi-3/fastapi-3.json",
  "./content/fastapi-4/fastapi-4.json",
  "./content/web-integration/web-integration.json",
  "./content/ai-theory/ai-theory.json",
  "./content/ai-prompting/ai-prompting.json",
  "./content/ai-integration/ai-integration.json",
  "./content/ai-rag/ai-rag.json",
  "./content/ai-agents/ai-agents.json",
];

const PYODIDE_ASSETS = [
  PYODIDE_ROOT + "pyodide.mjs",
  PYODIDE_ROOT + "pyodide.asm.mjs",
  PYODIDE_ROOT + "pyodide.asm.wasm",
  PYODIDE_ROOT + "python_stdlib.zip",
  PYODIDE_ROOT + "pyodide-lock.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const all = SHELL.concat(PRECACHE, PYODIDE_ASSETS);
      await Promise.all(
        all.map((url) =>
          cache.add(new Request(url, { mode: "cors" })).catch(() => {})
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const copy = response.clone();
      caches
        .open(CACHE)
        .then((c) => c.put(request, copy))
        .catch(() => {});
    }
    return response;
  } catch (e) {
    const cached = await caches.match(request);
    if (cached) return cached;
    return new Response(
      "Офлайн: этот ресурс ещё не закэширован. Откройте курс один раз с интернетом.",
      { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
    );
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const copy = response.clone();
      caches
        .open(CACHE)
        .then((c) => c.put(request, copy))
        .catch(() => {});
    }
    return response;
  } catch (e) {
    return new Response("Офлайн: нет кэша для этого ресурса.", { status: 503 });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  if (request.url.indexOf(PYODIDE_ROOT) === 0) {
    event.respondWith(cacheFirst(request));
  } else {
    // Свой origin и всё остальное — network-first (свежесть важнее).
    event.respondWith(networkFirst(request));
  }
});
