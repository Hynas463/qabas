"""Qabas local server.

- Serves index.html + manifest.json + service-worker.js + icons/* + css/*.css + js/*.js
  (or fallback qabas_v<N>.html) at http://127.0.0.1:8765/
  (stable origin so localStorage / IndexedDB survive upgrades).
- GET  /health           -> status + active app file name
- POST /tts              -> edge-tts MP3 synthesis
- GET  /imports/pending  -> contents of every *.json waiting in imports/
- POST /imports/ack      -> moves acknowledged files from imports/ to imports/done/

Safe to run under pythonw.exe (no console): stdout/stderr are redirected to a log file.
"""
import asyncio
import json
import os
import re
import shutil
import sys
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSS_DIR = os.path.join(BASE_DIR, "css")
JS_DIR = os.path.join(BASE_DIR, "js")
ICONS_DIR = os.path.join(BASE_DIR, "icons")
PACKS_DIR = os.path.join(BASE_DIR, "packs")
PACKS_AUDIO_DIR = os.path.join(PACKS_DIR, "audio")
IMPORTS_DIR = os.path.join(BASE_DIR, "imports")
DONE_DIR = os.path.join(IMPORTS_DIR, "done")
LOG_PATH = os.path.join(BASE_DIR, "qabas_server.log")

ICON_MIME_TYPES = {
    ".png": "image/png",
    ".svg": "image/svg+xml; charset=utf-8",
    ".ico": "image/x-icon",
    ".webp": "image/webp",
}

ROOT_STATIC_FILES = {
    "/manifest.json": ("manifest.json", "application/manifest+json; charset=utf-8"),
    "/service-worker.js": ("service-worker.js", "application/javascript; charset=utf-8"),
}

HOST = "127.0.0.1"
PORT = 8765

DEFAULT_VOICES = {
    "en-GB": "en-GB-SoniaNeural",
    "en-US": "en-US-AriaNeural",
}

APP_FILE_RE = re.compile(r"^qabas_v(\d+)\.html$", re.IGNORECASE)


def _setup_silent_streams():
    """Under pythonw.exe sys.stdout/sys.stderr are None; redirect them to a log file."""
    if sys.stdout is None or sys.stderr is None:
        try:
            log = open(LOG_PATH, "a", encoding="utf-8", buffering=1)
        except OSError:
            log = open(os.devnull, "w")
        if sys.stdout is None:
            sys.stdout = log
        if sys.stderr is None:
            sys.stderr = log


def log(msg):
    try:
        with open(LOG_PATH, "a", encoding="utf-8") as fh:
            fh.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {msg}\n")
    except OSError:
        pass


def find_latest_app():
    """Return index.html when present, else the highest-numbered qabas_v<N>.html (ignores *_backup*)."""
    index_path = os.path.join(BASE_DIR, "index.html")
    if os.path.isfile(index_path):
        return "index.html"
    best_num, best_name = -1, None
    try:
        names = os.listdir(BASE_DIR)
    except OSError:
        return None
    for name in names:
        if "_backup" in name.lower():
            continue
        m = APP_FILE_RE.match(name)
        if not m or not os.path.isfile(os.path.join(BASE_DIR, name)):
            continue
        num = int(m.group(1))
        if num > best_num:
            best_num, best_name = num, name
    return best_name


def resolve_static_asset(raw_url_path: str):
    """Safely resolve PWA root files, /css/*.css, /js/*.js, and /icons/* with strict traversal protection."""
    clean = urllib.parse.unquote(raw_url_path.split("?", 1)[0])
    if "\x00" in clean or "\\" in clean or ".." in clean:
        return None, None
    if clean in ROOT_STATIC_FILES:
        rel, ctype = ROOT_STATIC_FILES[clean]
        allowed_root = BASE_DIR
    elif clean.startswith("/css/") and clean.lower().endswith(".css"):
        rel = clean[len("/css/"):]
        allowed_root = CSS_DIR
        ctype = "text/css; charset=utf-8"
    elif clean.startswith("/js/") and clean.lower().endswith(".js"):
        rel = clean[len("/js/"):]
        allowed_root = JS_DIR
        ctype = "application/javascript; charset=utf-8"
    elif clean.startswith("/icons/"):
        rel = clean[len("/icons/"):]
        ext = os.path.splitext(rel)[1].lower()
        if ext not in ICON_MIME_TYPES:
            return None, None
        allowed_root = ICONS_DIR
        ctype = ICON_MIME_TYPES[ext]
    elif clean.startswith("/packs/audio/") and clean.lower().endswith(".mp3"):
        rel = clean[len("/packs/audio/"):]
        allowed_root = PACKS_AUDIO_DIR
        ctype = "audio/mpeg"
    elif clean.startswith("/packs/") and clean.lower().endswith(".json"):
        rel = clean[len("/packs/"):]
        allowed_root = PACKS_DIR
        ctype = "application/json; charset=utf-8"
    else:
        return None, None
    if not rel or "/" in rel or os.path.basename(rel) != rel:
        return None, None
    root_real = os.path.realpath(allowed_root)
    target_real = os.path.realpath(os.path.join(allowed_root, rel))
    if os.path.dirname(target_real) != root_real or not os.path.isfile(target_real):
        return None, None
    return target_real, ctype


def ensure_import_dirs():
    os.makedirs(DONE_DIR, exist_ok=True)


def list_pending_imports():
    """Read every *.json directly inside imports/ (not done/). Bad files are reported, not fatal."""
    ensure_import_dirs()
    files, errors = [], []
    for name in sorted(os.listdir(IMPORTS_DIR)):
        full = os.path.join(IMPORTS_DIR, name)
        if not os.path.isfile(full) or not name.lower().endswith(".json"):
            continue
        try:
            with open(full, "r", encoding="utf-8-sig") as fh:
                files.append({"name": name, "data": json.load(fh)})
        except Exception as exc:  # noqa: BLE001
            errors.append({"name": name, "error": str(exc)[:200]})
    return files, errors


def ack_imports(names):
    """Move acknowledged files into imports/done/. Only plain file names inside imports/ are allowed."""
    ensure_import_dirs()
    imports_real = os.path.realpath(IMPORTS_DIR)
    moved, rejected = [], []
    for raw in names or []:
        if not isinstance(raw, str):
            rejected.append(str(raw))
            continue
        name = os.path.basename(raw.replace("\\", "/"))
        if not name or name != raw or not name.lower().endswith(".json"):
            rejected.append(raw)
            continue
        src = os.path.realpath(os.path.join(IMPORTS_DIR, name))
        # must be a regular file living directly inside imports/
        if os.path.dirname(src) != imports_real or not os.path.isfile(src):
            rejected.append(raw)
            continue
        dest = os.path.join(DONE_DIR, name)
        if os.path.exists(dest):
            stem, ext = os.path.splitext(name)
            dest = os.path.join(DONE_DIR, f"{stem}_{time.strftime('%Y%m%d_%H%M%S')}{ext}")
        try:
            shutil.move(src, dest)
            moved.append(name)
        except OSError as exc:
            log(f"ack move failed for {name}: {exc}")
            rejected.append(raw)
    return moved, rejected


async def synthesize_mp3(text: str, voice: str, rate: str) -> bytes:
    import edge_tts  # imported lazily so the server still starts if edge-tts is missing

    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    chunks = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
    return b"".join(chunks)


class QabasHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def _send(self, code, body=b"", ctype=None):
        self.send_response(code)
        self._cors()
        self.send_header("Cache-Control", "no-store")
        if ctype:
            self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if body and self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, code, obj):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"),
                   "application/json; charset=utf-8")

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        return json.loads(self.rfile.read(length).decode("utf-8")) if length else {}

    def do_OPTIONS(self):
        self._send(204)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            latest = find_latest_app()
            if not latest:
                self._send(404, "No index.html or qabas_v*.html file found".encode("utf-8"), "text/plain; charset=utf-8")
                return
            with open(os.path.join(BASE_DIR, latest), "rb") as fh:
                self._send(200, fh.read(), "text/html; charset=utf-8")
        elif path in ROOT_STATIC_FILES or path.startswith(("/css/", "/js/", "/icons/", "/packs/")):
            asset_path, ctype = resolve_static_asset(self.path)
            if not asset_path:
                self._send(404)
                return
            with open(asset_path, "rb") as fh:
                self._send(200, fh.read(), ctype)
        elif path == "/health":
            self._json(200, {"status": "ok", "voices": DEFAULT_VOICES, "app": find_latest_app()})
        elif path == "/imports/pending":
            files, errors = list_pending_imports()
            self._json(200, {"files": files, "errors": errors})
        elif path == "/favicon.ico":
            fav_path, fav_ctype = resolve_static_asset("/icons/favicon.ico")
            if fav_path:
                with open(fav_path, "rb") as fh:
                    self._send(200, fh.read(), fav_ctype)
            else:
                self._send(204)
        else:
            self._send(404)

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path == "/tts":
            self._handle_tts()
        elif path == "/imports/ack":
            try:
                data = self._read_json_body()
                moved, rejected = ack_imports(data.get("files") if isinstance(data, dict) else None)
                self._json(200, {"moved": moved, "rejected": rejected})
            except Exception as exc:  # noqa: BLE001
                self._json(400, {"error": str(exc)})
        else:
            self._send(404)

    def _handle_tts(self):
        try:
            data = self._read_json_body()
            text = (data.get("text") or "").strip()
            accent = data.get("accent") or "en-GB"
            voice = (data.get("voice") or DEFAULT_VOICES.get(accent, DEFAULT_VOICES["en-GB"])).strip()
            rate = (data.get("rate") or "+0%").strip()
            if not text:
                raise ValueError("Text is required")
            mp3_bytes = asyncio.run(synthesize_mp3(text, voice, rate))
            self._send(200, mp3_bytes, "audio/mpeg")
        except Exception as exc:  # noqa: BLE001
            self._json(400, {"error": str(exc)})

    def log_message(self, format, *args):  # keep quiet (no console under pythonw)
        pass

    def log_error(self, format, *args):
        log("http error: " + (format % args))


class QabasServer(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR lets a second instance bind the same port; keep it exclusive.
    allow_reuse_address = False
    daemon_threads = True

    def handle_error(self, request, client_address):
        exc = sys.exc_info()[1]
        if isinstance(exc, (ConnectionResetError, ConnectionAbortedError, BrokenPipeError)):
            return
        log(f"socket error from {client_address}: {exc!r}")


def main():
    _setup_silent_streams()
    ensure_import_dirs()
    try:
        server = QabasServer((HOST, PORT), QabasHandler)
    except OSError as exc:
        log(f"cannot bind {HOST}:{PORT} (already running?): {exc}")
        print(f"Port {PORT} unavailable (server already running?): {exc}")
        return 1
    log(f"server started on http://{HOST}:{PORT} serving {find_latest_app()}")
    print(f"Qabas server running at http://{HOST}:{PORT}  (app: {find_latest_app()})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
