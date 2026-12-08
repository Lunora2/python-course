#!/usr/bin/env python3
"""Статический сервер курса.

Отдаёт файлы прямо из этой папки (единственный источник истины), поэтому любое
изменение сразу видно при следующей загрузке страницы. Скрывает приватное
(.omo, qa, .git, __pycache__) и любые .py-файлы. HTML/JS/JSON/CSS отдаёт с
Cache-Control: no-cache, чтобы браузер и service worker всегда получали свежее.

Запуск:
    python3 serve.py                 # http://127.0.0.1:8000
    python3 serve.py --port 8123     # для туннеля
    python3 serve.py --bind 0.0.0.0  # доступ по локальной сети
"""
import argparse
import http.server
import os
import shutil
import sys
from urllib.parse import unquote, urlsplit

ROOT = os.path.dirname(os.path.abspath(__file__))
DENY_NAMES = {".omo", ".git", "qa", "__pycache__"}

MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".wasm": "application/wasm",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/plain; charset=utf-8",
}

NOCACHE_EXT = {".html", ".css", ".js", ".mjs", ".json", ".webmanifest"}


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "PyCourse/1.0"

    def do_GET(self):
        self._serve(head_only=False)

    def do_HEAD(self):
        self._serve(head_only=True)

    def _denied(self, rel_parts):
        for part in rel_parts:
            if part.startswith(".") or part in DENY_NAMES:
                return True
        return False

    def _serve(self, head_only):
        raw_path = unquote(urlsplit(self.path).path)
        if raw_path in ("", "/"):
            raw_path = "/index.html"

        full = os.path.normpath(os.path.join(ROOT, raw_path.lstrip("/")))
        if full != ROOT and not full.startswith(ROOT + os.sep):
            self.send_error(404)
            return

        rel = os.path.relpath(full, ROOT)
        rel_parts = [] if rel == "." else rel.split(os.sep)
        if self._denied(rel_parts):
            self.send_error(404)
            return

        if os.path.isdir(full):
            index = os.path.join(full, "index.html")
            if os.path.isfile(index):
                full = index
            else:
                self.send_error(404)
                return

        if not os.path.isfile(full):
            self.send_error(404)
            return

        ext = os.path.splitext(full)[1].lower()
        if ext == ".py":
            self.send_error(404)
            return

        try:
            size = os.path.getsize(full)
            self.send_response(200)
            self.send_header("Content-Type", MIME.get(ext, "application/octet-stream"))
            self.send_header("Content-Length", str(size))
            if ext in NOCACHE_EXT:
                self.send_header("Cache-Control", "no-cache, must-revalidate")
            else:
                self.send_header("Cache-Control", "public, max-age=3600")
            self.end_headers()
            if not head_only:
                with open(full, "rb") as fh:
                    shutil.copyfileobj(fh, self.wfile)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def main():
    ap = argparse.ArgumentParser(description="Статический сервер курса Python Core")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--bind", default="127.0.0.1")
    args = ap.parse_args()

    httpd = http.server.ThreadingHTTPServer((args.bind, args.port), Handler)
    print(
        "Serving %s on http://%s:%d" % (ROOT, args.bind, args.port),
        flush=True,
    )
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
