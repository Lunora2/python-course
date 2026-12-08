// js/pyodide-worker.js
// Модульный Web Worker: загружает Pyodide и исполняет код, не блокируя UI.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

let pyodide = null;
let stdoutLines = [];
let stderrLines = [];

async function ensurePyodide() {
  if (pyodide) return pyodide;
  pyodide = await loadPyodide({
    stdout: (line) => stdoutLines.push(line),
    stderr: (line) => stderrLines.push(line),
  });
  return pyodide;
}

self.onmessage = async (event) => {
  const data = event.data || {};
  const id = data.id;
  const code = data.code;

  stdoutLines = [];
  stderrLines = [];
  let error = null;

  try {
    const py = await ensurePyodide();
    const globals = py.globals.get("dict")();
    try {
      await py.runPythonAsync(String(code == null ? "" : code), {
        globals: globals,
      });
    } finally {
      globals.destroy();
    }
  } catch (e) {
    error = e && e.message ? e.message : String(e);
  }

  self.postMessage({
    id: id,
    stdout: stdoutLines.join("\n"),
    stderr: stderrLines.join("\n"),
    error: error,
    result: undefined,
  });
};
