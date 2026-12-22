"""Qabas local server.

- Serves index.html + manifest.json + service-worker.js + icons/* + css/*.css + js/*.js + packs/*
  (or fallback qabas_v<N>.html) at http://127.0.0.1:8765/ (or 0.0.0.0:8765 with --lan).
- GET  /health           -> status + active app file name
- POST /tts              -> edge-tts MP3 synthesis
- GET  /imports/pending  -> contents of every *.json waiting in imports/
- POST /imports/ack      -> moves acknowledged files from imports/ to imports/done/
- POST /sync             -> PIN-protected bidirectional Wi-Fi sync (items + SM-2 progressMap)

Safe to run under pythonw.exe (no console): stdout/stderr are redirected to a log file.
"""
import argparse
import asyncio
import hmac
import json
import os
import re
import secrets
import shutil
import socket
import sys
import threading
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
SYNC_STATE_PATH = os.path.join(BASE_DIR, "sync_state.json")
SYNC_PIN_PATH = os.path.join(BASE_DIR, ".sync_pin")

SYNC_LOCK = threading.Lock()
ACTIVE_SYNC_PIN = ""
CONTENT_SECTIONS = ("sentences", "words", "tenses", "dialogues")
CARD_SECTIONS = ("sentences", "words", "tenses")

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


def detect_lan_ip() -> str:
    """Best-effort detection of the primary LAN IPv4 address without sending network traffic."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    try:
        ip = socket.gethostbyname(socket.gethostname())
        if ip and not ip.startswith("127."):
            return ip
    except OSError:
        pass
    return "127.0.0.1"


def load_or_create_sync_pin(cli_pin: str = "") -> str:
    """Load saved local 6-digit PIN from .sync_pin, generate one securely, or honor --pin."""
    cleaned_cli = str(cli_pin or "").strip()
    if cleaned_cli:
        return cleaned_cli
    if os.path.isfile(SYNC_PIN_PATH):
        try:
            with open(SYNC_PIN_PATH, "r", encoding="utf-8") as fh:
                saved = fh.read().strip()
                if len(saved) >= 4:
                    return saved
        except OSError:
            pass
    pin = f"{secrets.randbelow(1_000_000):06d}"
    try:
        with open(SYNC_PIN_PATH, "w", encoding="utf-8") as fh:
            fh.write(pin + "\n")
    except OSError as exc:
        log(f"could not persist .sync_pin: {exc}")
    return pin


def verify_sync_pin(candidate) -> bool:
    """Constant-time PIN comparison via hmac.compare_digest."""
    expected = str(ACTIVE_SYNC_PIN or "").strip()
    if not expected:
        return False
    cand_str = str(candidate or "").strip()
    if not cand_str:
        return False
    return hmac.compare_digest(cand_str.encode("utf-8"), expected.encode("utf-8"))


def _norm_key(val) -> str:
    return re.sub(r"\s+", " ", str(val or "").strip()).lower()


def _extract_ts(obj, fallback_keys=()) -> int:
    if not isinstance(obj, dict):
        return 0
    for key in ("updatedAt", *fallback_keys):
        raw = obj.get(key)
        if isinstance(raw, (int, float)) and raw > 0:
            return int(raw)
        if isinstance(raw, str) and raw.strip().isdigit():
            return int(raw.strip())
    return 0


def _empty_sync_state() -> dict:
    return {
        "version": 1,
        "updatedAt": 0,
        "items": {sec: [] for sec in CONTENT_SECTIONS},
        "progressMap": {},
    }


def _load_sync_state_unlocked() -> dict:
    if not os.path.isfile(SYNC_STATE_PATH):
        return _empty_sync_state()
    try:
        with open(SYNC_STATE_PATH, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if not isinstance(data, dict):
            return _empty_sync_state()
        raw_items = data.get("items") if isinstance(data.get("items"), dict) else {}
        items_out = {
            sec: [x for x in (raw_items.get(sec) or []) if isinstance(x, dict)]
            for sec in CONTENT_SECTIONS
        }
        raw_prog = data.get("progressMap") if isinstance(data.get("progressMap"), dict) else {}
        prog_out = {str(k): v for k, v in raw_prog.items() if isinstance(v, dict)}
        return {
            "version": 1,
            "updatedAt": int(data.get("updatedAt") or 0),
            "items": items_out,
            "progressMap": prog_out,
        }
    except Exception as exc:  # noqa: BLE001
        log(f"failed reading sync_state.json, starting fresh: {exc}")
        return _empty_sync_state()


def _save_sync_state_unlocked(state: dict):
    tmp_path = SYNC_STATE_PATH + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(state, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    os.replace(tmp_path, SYNC_STATE_PATH)


def _fill_missing_optional_fields(target: dict, source: dict):
    for opt_key in ("pronAr", "audioUrl", "iraqi", "note", "pos", "kind", "role", "formula"):
        if not str(target.get(opt_key) or "").strip() and str(source.get(opt_key) or "").strip():
            target[opt_key] = str(source[opt_key]).strip()
    for arr_key in ("examples", "exampleAudioUrls"):
        if not target.get(arr_key) and isinstance(source.get(arr_key), list) and source[arr_key]:
            target[arr_key] = source[arr_key]


def merge_with_local_sync_state(client_payload: dict) -> dict:
    """Thread-safely merge incoming items & SM-2 progressMap into sync_state.json by latest updatedAt."""
    now_ms = int(time.time() * 1000)
    inc_items = client_payload.get("items") if isinstance(client_payload.get("items"), dict) else {}
    inc_prog = client_payload.get("progressMap") if isinstance(client_payload.get("progressMap"), dict) else {}

    with SYNC_LOCK:
        state = _load_sync_state_unlocked()
        srv_items = state["items"]
        srv_prog = state["progressMap"]

        added_count = 0
        updated_count = 0
        id_remap = {}  # incoming duplicate-text ID -> canonical server ID

        # 1. Merge study/review cards (sentences, words, tenses)
        for sec in CARD_SECTIONS:
            existing_list = srv_items.get(sec) or []
            by_id = {}
            by_norm = {}
            for idx, item in enumerate(existing_list):
                cid = str(item.get("id") or "").strip()
                nk = _norm_key(item.get("en"))
                if cid:
                    by_id[cid] = idx
                if nk and nk not in by_norm:
                    by_norm[nk] = idx

            for raw_card in inc_items.get(sec) or []:
                if not isinstance(raw_card, dict):
                    continue
                en = str(raw_card.get("en") or "").strip()
                msa = str(raw_card.get("msa") or "").strip()
                if not en or not msa:
                    continue
                cid = re.sub(r"[^A-Za-z0-9_.:-]", "_", str(raw_card.get("id") or "").strip()) or f"{sec[0]}_{now_ms}"
                nk = _norm_key(en)
                card_copy = dict(raw_card)
                card_copy["id"] = cid
                card_copy["en"] = en
                card_copy["msa"] = msa

                match_idx = by_id.get(cid)
                if match_idx is None and nk in by_norm:
                    match_idx = by_norm[nk]

                if match_idx is None:
                    existing_list.append(card_copy)
                    new_idx = len(existing_list) - 1
                    by_id[cid] = new_idx
                    if nk:
                        by_norm[nk] = new_idx
                    added_count += 1
                else:
                    srv_card = existing_list[match_idx]
                    canon_id = str(srv_card.get("id") or cid)
                    if cid != canon_id:
                        id_remap[cid] = canon_id
                    inc_ts = _extract_ts(card_copy)
                    srv_ts = _extract_ts(srv_card)
                    if inc_ts > srv_ts:
                        merged_card = dict(srv_card)
                        merged_card.update(card_copy)
                        merged_card["id"] = canon_id
                        _fill_missing_optional_fields(merged_card, srv_card)
                        existing_list[match_idx] = merged_card
                        updated_count += 1
                    else:
                        _fill_missing_optional_fields(srv_card, card_copy)

            srv_items[sec] = existing_list

        # 2. Merge dialogues
        dlg_list = srv_items.get("dialogues") or []
        dlg_by_id = {}
        dlg_by_title = {}
        for idx, dlg in enumerate(dlg_list):
            did = str(dlg.get("id") or "").strip()
            tk = _norm_key(dlg.get("title"))
            if did:
                dlg_by_id[did] = idx
            if tk and tk not in dlg_by_title:
                dlg_by_title[tk] = idx

        for raw_dlg in inc_items.get("dialogues") or []:
            if not isinstance(raw_dlg, dict):
                continue
            title = str(raw_dlg.get("title") or "").strip()
            if not title:
                continue
            did = re.sub(r"[^A-Za-z0-9_.:-]", "_", str(raw_dlg.get("id") or "").strip()) or f"d_{now_ms}"
            tk = _norm_key(title)
            dlg_copy = dict(raw_dlg)
            dlg_copy["id"] = did
            dlg_copy["title"] = title
            dlg_copy["audioId"] = None  # local IndexedDB blob IDs are device-specific

            match_idx = dlg_by_id.get(did)
            if match_idx is None and tk in dlg_by_title:
                match_idx = dlg_by_title[tk]

            if match_idx is None:
                dlg_list.append(dlg_copy)
                new_idx = len(dlg_list) - 1
                dlg_by_id[did] = new_idx
                if tk:
                    dlg_by_title[tk] = new_idx
                added_count += 1
            else:
                srv_dlg = dlg_list[match_idx]
                canon_did = str(srv_dlg.get("id") or did)
                inc_ts = _extract_ts(dlg_copy)
                srv_ts = _extract_ts(srv_dlg)
                if inc_ts > srv_ts:
                    dlg_copy["id"] = canon_did
                    dlg_list[match_idx] = dlg_copy
                    updated_count += 1

        srv_items["dialogues"] = dlg_list

        # 3. Merge SM-2 progressMap by latest updatedAt (with fallback to lastReviewed / studiedAt)
        for raw_cid, p_val in inc_prog.items():
            if not isinstance(p_val, dict):
                continue
            clean_cid = id_remap.get(str(raw_cid), str(raw_cid))
            inc_pts = _extract_ts(p_val, ("lastReviewed", "studiedAt"))
            p_copy = dict(p_val)
            if inc_pts > 0 and not p_copy.get("updatedAt"):
                p_copy["updatedAt"] = inc_pts

            if clean_cid not in srv_prog:
                srv_prog[clean_cid] = p_copy
                added_count += 1
            else:
                srv_pts = _extract_ts(srv_prog[clean_cid], ("lastReviewed", "studiedAt"))
                if inc_pts > srv_pts:
                    srv_prog[clean_cid] = p_copy
                    updated_count += 1

        # 4. Reconcile card review flags with merged SM-2 schedules
        for sec in CARD_SECTIONS:
            for card in srv_items.get(sec) or []:
                cid = str(card.get("id") or "")
                p = srv_prog.get(cid)
                if isinstance(p, dict) and (p.get("due") or p.get("dueAt")):
                    card["status"] = "review"
                    card["inReview"] = True

        total_items = sum(len(srv_items.get(sec) or []) for sec in CONTENT_SECTIONS)
        state["updatedAt"] = now_ms
        _save_sync_state_unlocked(state)

        return {
            "ok": True,
            "serverTime": now_ms,
            "items": srv_items,
            "progressMap": srv_prog,
            "summary": {
                "added": added_count,
                "updated": updated_count,
                "total": total_items,
                "totalProgress": len(srv_prog),
            },
        }


class QabasHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Qabas-Pin")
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
        elif path == "/sync":
            self._handle_sync()
        elif path == "/imports/ack":
            try:
                data = self._read_json_body()
                moved, rejected = ack_imports(data.get("files") if isinstance(data, dict) else None)
                self._json(200, {"moved": moved, "rejected": rejected})
            except Exception as exc:  # noqa: BLE001
                self._json(400, {"error": str(exc)})
        else:
            self._send(404)

    def _handle_sync(self):
        try:
            data = self._read_json_body()
            if not isinstance(data, dict):
                self._json(400, {"ok": False, "error": "invalid_json", "message": "بيانات المزامنة غير صالحة"})
                return
            header_pin = self.headers.get("X-Qabas-Pin")
            candidate_pin = header_pin if header_pin is not None else data.get("pin")
            if not verify_sync_pin(candidate_pin):
                self._json(401, {"ok": False, "error": "invalid_pin", "message": "رمز PIN غير صحيح"})
                return
            merged = merge_with_local_sync_state(data)
            self._json(200, merged)
        except Exception as exc:  # noqa: BLE001
            log(f"sync error: {exc}")
            self._json(400, {"ok": False, "error": "sync_failed", "message": str(exc)[:200]})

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


def main(argv=None):
    global ACTIVE_SYNC_PIN
    parser = argparse.ArgumentParser(description="Qabas local TTS & Wi-Fi Sync server")
    parser.add_argument("--lan", action="store_true", help="Listen on 0.0.0.0 so phones on the same Wi-Fi can sync")
    parser.add_argument("--pin", type=str, default="", help="Custom 6-digit PIN for POST /sync (optional)")
    parser.add_argument("--port", type=int, default=PORT, help=f"TCP port to bind (default: {PORT})")
    args = parser.parse_args(argv)

    _setup_silent_streams()
    ensure_import_dirs()
    ACTIVE_SYNC_PIN = load_or_create_sync_pin(args.pin)
    bind_host = "0.0.0.0" if args.lan else HOST
    bind_port = args.port

    try:
        server = QabasServer((bind_host, bind_port), QabasHandler)
    except OSError as exc:
        log(f"cannot bind {bind_host}:{bind_port} (already running?): {exc}")
        print(f"Port {bind_port} unavailable (server already running?): {exc}")
        return 1

    app_name = find_latest_app()
    log(f"server started on http://{bind_host}:{bind_port} (lan={args.lan}) serving {app_name}")
    print(f"Qabas server running at http://127.0.0.1:{bind_port}  (app: {app_name})")
    if args.lan:
        lan_ip = detect_lan_ip()
        print("=" * 54)
        print("  Qabas Local Wi-Fi Sync Enabled (--lan)")
        print(f"  LAN Address : http://{lan_ip}:{bind_port}")
        print(f"  Sync PIN    : {ACTIVE_SYNC_PIN}")
        print("=" * 54)
    else:
        print(f"Local Sync PIN: {ACTIVE_SYNC_PIN}  (pass --lan to sync with phone over Wi-Fi)")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
