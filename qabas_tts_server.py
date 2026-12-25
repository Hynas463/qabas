"""Qabas local server.

- Serves index.html + manifest.json + service-worker.js + icons/* + css/*.css + js/*.js + packs/*
  (or fallback qabas_v<N>.html) at http://127.0.0.1:8765/ (or 0.0.0.0:8765 with --lan).
- GET  /health           -> status + active app file name
- POST /tts              -> edge-tts MP3 synthesis
- GET  /imports/pending  -> contents of every *.json waiting in imports/
- POST /imports/ack      -> moves acknowledged files from imports/ to imports/done/
- POST /sync             -> PIN-protected bidirectional Wi-Fi sync (items + SM-2 progressMap)
- POST /publish-pack     -> PIN-protected selective public archive pack publisher (no SM-2 data)
- POST /git-publish-cards -> PIN-protected audio reindex + git add/commit/push for packs/ only

Safe to run under pythonw.exe (no console): stdout/stderr are redirected to a log file.
"""
import argparse
import asyncio
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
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
PACKS_MANIFEST_PATH = os.path.join(PACKS_DIR, "manifest.json")
PACKS_AUDIO_MAP_PATH = os.path.join(PACKS_DIR, "audio-map.json")
PUBLIC_PACK_PATH = os.path.join(PACKS_DIR, "public-pack.json")
IMPORTS_DIR = os.path.join(BASE_DIR, "imports")
DONE_DIR = os.path.join(IMPORTS_DIR, "done")
LOG_PATH = os.path.join(BASE_DIR, "qabas_server.log")
SYNC_STATE_PATH = os.path.join(BASE_DIR, "sync_state.json")
SYNC_PIN_PATH = os.path.join(BASE_DIR, ".sync_pin")

SYNC_LOCK = threading.Lock()
MANIFEST_LOCK = threading.Lock()
AUDIO_GEN_LOCK = threading.Lock()
_AUDIO_RESCAN_LOCK = threading.Lock()
_audio_rescan_pending = False

PIN_RATE_LIMIT_MAX_ATTEMPTS = 5
PIN_RATE_LIMIT_LOCKOUT_SECONDS = 600
_PIN_RATE_LOCK = threading.Lock()
_PIN_ATTEMPTS = {}

DIALOGUE_STEM_FALLBACK_RE = re.compile(r"^((?:sp_)?d_[A-Za-z0-9]+)_(\d+)$")

ACTIVE_SYNC_PIN = ""
CONTENT_SECTIONS = ("sentences", "words", "tenses", "dialogues")
CARD_SECTIONS = ("sentences", "words", "tenses")
BG_AUDIO_CARD_SECTIONS = ("words", "sentences")

BG_DEFAULT_CARD_VOICE = "en-US-AvaMultilingualNeural"
BG_MALE_VOICES = (
    "en-US-AndrewMultilingualNeural",
    "en-US-BrianMultilingualNeural",
)
BG_FEMALE_VOICES = (
    "en-US-AvaMultilingualNeural",
    "en-US-EmmaMultilingualNeural",
)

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
    "en-US": "en-US-AvaMultilingualNeural",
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
        sub = clean[len("/packs/audio/"):]
        if sub.startswith("en-GB/") or sub.startswith("en-US/"):
            acc_dir, rel = sub.split("/", 1)
            allowed_root = os.path.join(PACKS_AUDIO_DIR, acc_dir)
        else:
            rel = sub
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

    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch="+0Hz")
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


def check_pin_rate_limit(client_ip: str) -> int:
    """Return remaining lockout seconds for client_ip (0 if not blocked)."""
    now = time.monotonic()
    with _PIN_RATE_LOCK:
        rec = _PIN_ATTEMPTS.get(client_ip)
        if not rec:
            return 0
        blocked_until = float(rec.get("blocked_until") or 0.0)
        if blocked_until > now:
            return max(1, int(blocked_until - now + 0.999))
        if blocked_until > 0:
            _PIN_ATTEMPTS.pop(client_ip, None)
        return 0


def record_pin_failure(client_ip: str):
    """Record a failed PIN attempt. Returns (remaining_attempts, lockout_seconds)."""
    now = time.monotonic()
    with _PIN_RATE_LOCK:
        rec = _PIN_ATTEMPTS.get(client_ip) or {"fails": 0, "blocked_until": 0.0}
        if float(rec.get("blocked_until") or 0.0) > now:
            rem = max(1, int(rec["blocked_until"] - now + 0.999))
            return 0, rem
        fails = int(rec.get("fails") or 0) + 1
        if fails >= PIN_RATE_LIMIT_MAX_ATTEMPTS:
            _PIN_ATTEMPTS[client_ip] = {
                "fails": 0,
                "blocked_until": now + PIN_RATE_LIMIT_LOCKOUT_SECONDS,
            }
            return 0, PIN_RATE_LIMIT_LOCKOUT_SECONDS
        _PIN_ATTEMPTS[client_ip] = {"fails": fails, "blocked_until": 0.0}
        return PIN_RATE_LIMIT_MAX_ATTEMPTS - fails, 0


def clear_pin_failures(client_ip: str):
    """Clear failed PIN counter after a successful authentication."""
    with _PIN_RATE_LOCK:
        _PIN_ATTEMPTS.pop(client_ip, None)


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


def _fill_missing_dialogue_line_fields(target_dlg: dict, source_dlg: dict):
    t_lines = target_dlg.get("lines")
    s_lines = source_dlg.get("lines")
    if not isinstance(t_lines, list) or not isinstance(s_lines, list):
        return
    for idx, t_ln in enumerate(t_lines):
        if idx >= len(s_lines):
            break
        s_ln = s_lines[idx]
        if not isinstance(t_ln, dict) or not isinstance(s_ln, dict):
            continue
        if _norm_key(t_ln.get("en")) and _norm_key(t_ln.get("en")) == _norm_key(s_ln.get("en")):
            for opt_key in ("pronAr", "audioUrl", "speaker", "gender"):
                if not str(t_ln.get(opt_key) or "").strip() and str(s_ln.get(opt_key) or "").strip():
                    t_ln[opt_key] = str(s_ln[opt_key]).strip()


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
                    _fill_missing_dialogue_line_fields(dlg_copy, srv_dlg)
                    dlg_list[match_idx] = dlg_copy
                    updated_count += 1
                else:
                    _fill_missing_dialogue_line_fields(srv_dlg, dlg_copy)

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


def _sanitize_audio_id(raw: str, prefix: str = "c") -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_.-]", "_", str(raw or "").strip())
    return cleaned or f"{prefix}_item"


def _normalize_speaker_gender(raw) -> str:
    g = str(raw or "").strip().lower()
    if g in ("male", "m"):
        return "male"
    if g in ("female", "f"):
        return "female"
    return "unknown"


def _dialogue_speaker_key(line: dict) -> str:
    s = str(line.get("speaker") or "").strip()
    if s:
        return s
    n = str(line.get("name") or "").strip()
    return n or "A"


def _assign_bg_dialogue_voices(lines: list) -> dict:
    """Assign natural Multilingual Neural voices per speaker in a dialogue by gender."""
    speakers = []
    by_key = {}
    for line in lines or []:
        if not isinstance(line, dict):
            continue
        k = _dialogue_speaker_key(line)
        g = _normalize_speaker_gender(line.get("gender"))
        if k not in by_key:
            sp = {"key": k, "gender": g}
            by_key[k] = sp
            speakers.append(sp)
        elif g != "unknown" and by_key[k]["gender"] == "unknown":
            by_key[k]["gender"] = g

    male_idx = 0
    female_idx = 0
    unknown_turn = 0
    voice_map = {}

    for sp in speakers:
        g = sp["gender"]
        if g == "male":
            voice_map[sp["key"]] = BG_MALE_VOICES[male_idx % len(BG_MALE_VOICES)]
            male_idx += 1
        elif g == "female":
            voice_map[sp["key"]] = BG_FEMALE_VOICES[female_idx % len(BG_FEMALE_VOICES)]
            female_idx += 1
        else:
            if unknown_turn % 2 == 0:
                voice_map[sp["key"]] = BG_MALE_VOICES[male_idx % len(BG_MALE_VOICES)]
                male_idx += 1
            else:
                voice_map[sp["key"]] = BG_FEMALE_VOICES[female_idx % len(BG_FEMALE_VOICES)]
                female_idx += 1
            unknown_turn += 1

    return voice_map


def _resolve_local_audio_target(existing_audio_url, default_filename: str, accent: str = "en-GB"):
    """Return (rel_url, abs_path) strictly inside PACKS_AUDIO_DIR/<accent>/ (never root packs/audio/)."""
    acc = accent if accent in SUPPORTED_AUDIO_ACCENTS else "en-GB"
    raw = str(existing_audio_url or "").strip().replace("\\", "/")
    fname = ""
    if raw.startswith("packs/audio/") and raw.lower().endswith(".mp3"):
        rest = raw[len("packs/audio/"):]
        parts = [p for p in rest.split("/") if p]
        if len(parts) == 2 and parts[0] in SUPPORTED_AUDIO_ACCENTS and ".." not in parts[1] and os.path.basename(parts[1]) == parts[1]:
            acc = parts[0]
            fname = parts[1]
        elif len(parts) == 1 and ".." not in parts[0] and os.path.basename(parts[0]) == parts[0]:
            fname = parts[0]
    if not fname:
        fname = default_filename
    rel_url = f"packs/audio/{acc}/{fname}"
    abs_path = os.path.join(PACKS_AUDIO_DIR, acc, fname)
    return rel_url, abs_path


def _collect_sync_audio_plan(items_dict: dict):
    """Scan words, sentences, and dialogues in sync_state.json for missing MP3s or unlinked existing MP3s."""
    jobs = []
    ready_links = []
    seen_out_paths = set()

    for sec in BG_AUDIO_CARD_SECTIONS:
        for card in items_dict.get(sec) or []:
            if not isinstance(card, dict):
                continue
            text = str(card.get("en") or "").strip()
            raw_id = str(card.get("id") or "").strip()
            if not text or not raw_id:
                continue
            cid = _sanitize_audio_id(raw_id, sec[0])
            rel_url, abs_path = _resolve_local_audio_target(card.get("audioUrl"), f"{cid}.mp3")
            if os.path.isfile(abs_path) and os.path.getsize(abs_path) > 0:
                if card.get("audioUrl") != rel_url:
                    ready_links.append(("card", sec, raw_id, None, rel_url, abs_path))
                continue
            if abs_path in seen_out_paths:
                continue
            seen_out_paths.add(abs_path)
            jobs.append({
                "kind": "card",
                "sec": sec,
                "id": raw_id,
                "line_idx": None,
                "rel_url": rel_url,
                "out_path": abs_path,
                "text": text,
                "voice": BG_DEFAULT_CARD_VOICE,
            })

    for dlg in items_dict.get("dialogues") or []:
        if not isinstance(dlg, dict):
            continue
        raw_did = str(dlg.get("id") or "").strip()
        if not raw_did:
            continue
        did = _sanitize_audio_id(raw_did, "d")
        lines = dlg.get("lines") or []
        voice_map = _assign_bg_dialogue_voices(lines)
        for line_idx, line in enumerate(lines):
            if not isinstance(line, dict):
                continue
            l_text = str(line.get("en") or "").strip()
            if not l_text:
                continue
            sp_key = _dialogue_speaker_key(line)
            voice = voice_map.get(sp_key, BG_DEFAULT_CARD_VOICE)
            rel_url, abs_path = _resolve_local_audio_target(line.get("audioUrl"), f"{did}_{line_idx}.mp3")
            if os.path.isfile(abs_path) and os.path.getsize(abs_path) > 0:
                if line.get("audioUrl") != rel_url:
                    ready_links.append(("dialogue_line", "dialogues", raw_did, line_idx, rel_url, abs_path))
                continue
            if abs_path in seen_out_paths:
                continue
            seen_out_paths.add(abs_path)
            jobs.append({
                "kind": "dialogue_line",
                "sec": "dialogues",
                "id": raw_did,
                "line_idx": line_idx,
                "rel_url": rel_url,
                "out_path": abs_path,
                "text": l_text,
                "voice": voice,
            })

    return jobs, ready_links


def _apply_ready_audio_links(links: list):
    """Thread-safely record audioUrl on synced items whose MP3 files exist on disk."""
    if not links:
        return
    with SYNC_LOCK:
        state = _load_sync_state_unlocked()
        srv_items = state["items"]
        now_ms = max(int(time.time() * 1000), int(state.get("updatedAt") or 0) + 1)
        changed = False

        cards_by_sec_id = {}
        for sec in BG_AUDIO_CARD_SECTIONS:
            cards_by_sec_id[sec] = {
                str(c.get("id") or "").strip(): c
                for c in (srv_items.get(sec) or [])
                if isinstance(c, dict) and str(c.get("id") or "").strip()
            }
        dlgs_by_id = {
            str(d.get("id") or "").strip(): d
            for d in (srv_items.get("dialogues") or [])
            if isinstance(d, dict) and str(d.get("id") or "").strip()
        }

        for kind, sec, item_id, line_idx, rel_url, abs_path in links:
            if not (os.path.isfile(abs_path) and os.path.getsize(abs_path) > 0):
                continue
            if kind == "card":
                card = cards_by_sec_id.get(sec, {}).get(item_id)
                if card is not None and card.get("audioUrl") != rel_url:
                    card["audioUrl"] = rel_url
                    card["updatedAt"] = now_ms
                    changed = True
            elif kind == "dialogue_line":
                dlg = dlgs_by_id.get(item_id)
                lines = dlg.get("lines") if isinstance(dlg, dict) else None
                if isinstance(lines, list) and isinstance(line_idx, int) and 0 <= line_idx < len(lines):
                    ln = lines[line_idx]
                    if isinstance(ln, dict) and ln.get("audioUrl") != rel_url:
                        ln["audioUrl"] = rel_url
                        dlg["updatedAt"] = now_ms
                        changed = True

        if changed:
            state["updatedAt"] = now_ms
            _save_sync_state_unlocked(state)


async def _synthesize_bg_jobs_async(jobs: list) -> tuple:
    """Synthesize missing MP3 jobs quietly with natural +0Hz pitch; stop early if offline."""
    import edge_tts

    os.makedirs(PACKS_AUDIO_DIR, exist_ok=True)
    completed_links = []
    failed_count = 0
    consecutive_failures = 0
    last_error = ""

    for job in jobs:
        out_path = job["out_path"]
        if os.path.isfile(out_path) and os.path.getsize(out_path) > 0:
            completed_links.append((
                job["kind"], job["sec"], job["id"], job["line_idx"], job["rel_url"], out_path
            ))
            continue

        tmp_path = out_path + ".bg.tmp"
        succeeded = False
        for attempt in range(2):
            try:
                comm = edge_tts.Communicate(
                    text=job["text"],
                    voice=job["voice"],
                    rate="+0%",
                    pitch="+0Hz",
                )
                await comm.save(tmp_path)
                if os.path.isfile(tmp_path) and os.path.getsize(tmp_path) > 0:
                    os.replace(tmp_path, out_path)
                    completed_links.append((
                        job["kind"], job["sec"], job["id"], job["line_idx"], job["rel_url"], out_path
                    ))
                    succeeded = True
                    consecutive_failures = 0
                    break
                raise RuntimeError("empty MP3 output")
            except Exception as exc:  # noqa: BLE001
                last_error = str(exc)
                if os.path.isfile(tmp_path):
                    try:
                        os.remove(tmp_path)
                    except OSError:
                        pass
                if attempt == 0:
                    await asyncio.sleep(0.8)

        if not succeeded:
            failed_count += 1
            consecutive_failures += 1
            if consecutive_failures >= 3:
                log(
                    f"background audio paused after {consecutive_failures} consecutive edge-tts failures "
                    f"(offline or service unreachable): {last_error[:200]}"
                )
                break

    return completed_links, failed_count, last_error


def _bump_patch_version(ver: str) -> str:
    cleaned = str(ver or "").strip().lstrip("vV")
    parts = cleaned.split(".")
    if len(parts) == 3 and all(p.isdigit() for p in parts):
        return f"{parts[0]}.{parts[1]}.{int(parts[2]) + 1}"
    return "1.0.0"


def _collect_dialogue_ids_for_index() -> set:
    dids = set()
    try:
        with SYNC_LOCK:
            state = _load_sync_state_unlocked()
        for dlg in (state.get("items") or {}).get("dialogues") or []:
            if isinstance(dlg, dict):
                raw_id = str(dlg.get("id") or "").strip()
                if raw_id:
                    dids.add(_sanitize_audio_id(raw_id, "d"))
    except Exception:  # noqa: BLE001
        pass
    return dids


def _atomic_write_json(path: str, data: dict):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp_path = path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    os.replace(tmp_path, path)


SUPPORTED_AUDIO_ACCENTS = ("en-GB", "en-US")


def _list_valid_audio_mp3s(accent: str = None):
    """Return sorted list of (filename, size_bytes) for valid MP3s in packs/audio/<accent>/, ignoring *.bg.tmp."""
    target_dir = os.path.join(PACKS_AUDIO_DIR, accent) if accent in SUPPORTED_AUDIO_ACCENTS else PACKS_AUDIO_DIR
    if not os.path.isdir(target_dir):
        return []
    entries = []
    try:
        names = sorted(os.listdir(target_dir))
    except OSError:
        return []
    for name in names:
        low = name.lower()
        if low.endswith(".bg.tmp") or not low.endswith(".mp3"):
            continue
        full = os.path.join(target_dir, name)
        if not os.path.isfile(full):
            continue
        try:
            size = os.path.getsize(full)
        except OSError:
            continue
        if size <= 0:
            continue
        entries.append((name, size))
    return entries


def _build_audio_map_items(mp3_entries: list, accent: str = None) -> dict:
    """Build cardId -> packs/audio/<accent>/<file>.mp3 map (adding _L<idx> aliases for dialogue lines)."""
    dialogue_ids = _collect_dialogue_ids_for_index()
    base_prefix = f"packs/audio/{accent}/" if accent in SUPPORTED_AUDIO_ACCENTS else "packs/audio/"
    items_map = {}
    for name, _size in mp3_entries:
        stem = name[:-4]  # strip .mp3
        rel_url = f"{base_prefix}{name}"
        matched_dlg = None
        matched_idx = None
        for did in dialogue_ids:
            prefix = did + "_"
            if stem.startswith(prefix):
                tail = stem[len(prefix):]
                if tail.isdigit():
                    matched_dlg = did
                    matched_idx = tail
                    break
        if matched_dlg is None:
            m = DIALOGUE_STEM_FALLBACK_RE.match(stem)
            if m:
                matched_dlg, matched_idx = m.group(1), m.group(2)
        if matched_dlg is not None and matched_idx is not None:
            items_map[f"{matched_dlg}_L{matched_idx}"] = rel_url
        items_map[stem] = rel_url
    return items_map


def _compute_audio_content_hash(mp3_entries: list, accent: str = None) -> str:
    """Compute a deterministic SHA-256 content hash from sorted filenames and each MP3's SHA-256 bytes."""
    target_dir = os.path.join(PACKS_AUDIO_DIR, accent) if accent in SUPPORTED_AUDIO_ACCENTS else PACKS_AUDIO_DIR
    master = hashlib.sha256()
    for name, _size in sorted(mp3_entries, key=lambda x: x[0]):
        full = os.path.join(target_dir, name)
        file_hash = hashlib.sha256()
        try:
            with open(full, "rb") as fh:
                for chunk in iter(lambda: fh.read(65536), b""):
                    file_hash.update(chunk)
        except OSError:
            continue
        master.update(name.encode("utf-8"))
        master.update(b":")
        master.update(file_hash.hexdigest().encode("ascii"))
        master.update(b"\n")
    return master.hexdigest()


def reindex_audio_pack(accent: str = None, force_write: bool = False, allowed_stems=None) -> dict:
    """Rebuild packs/audio-map.json and update per-accent audioPacks metadata in packs/manifest.json.

    Indexes packs/audio/en-GB/ and packs/audio/en-US/ separately, ignoring *.bg.tmp and zero-byte files.
    When allowed_stems is provided (a set of sanitized audio stems), only matching public clips are indexed.
    """
    per_accent_entries = {}
    per_accent_items = {}
    per_accent_hashes = {}
    for acc in SUPPORTED_AUDIO_ACCENTS:
        entries = _list_valid_audio_mp3s(acc)
        if allowed_stems is not None:
            entries = [(name, sz) for (name, sz) in entries if name[:-4] in allowed_stems]
        per_accent_entries[acc] = entries
        per_accent_items[acc] = _build_audio_map_items(entries, acc)
        per_accent_hashes[acc] = _compute_audio_content_hash(entries, acc)

    total_clips = sum(len(per_accent_entries[acc]) for acc in SUPPORTED_AUDIO_ACCENTS)
    total_bytes = sum(sz for acc in SUPPORTED_AUDIO_ACCENTS for _, sz in per_accent_entries[acc])
    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    with MANIFEST_LOCK:
        existing_accents_map = {}
        existing_accents_hash = {}
        if os.path.isfile(PACKS_AUDIO_MAP_PATH):
            try:
                with open(PACKS_AUDIO_MAP_PATH, "r", encoding="utf-8") as fh:
                    old_map = json.load(fh)
                if isinstance(old_map, dict) and isinstance(old_map.get("accents"), dict):
                    for acc in SUPPORTED_AUDIO_ACCENTS:
                        acc_node = old_map["accents"].get(acc)
                        if isinstance(acc_node, dict):
                            if isinstance(acc_node.get("items"), dict):
                                existing_accents_map[acc] = acc_node["items"]
                            if isinstance(acc_node.get("contentHash"), str) and acc_node["contentHash"].strip():
                                existing_accents_hash[acc] = acc_node["contentHash"].strip()
            except Exception:  # noqa: BLE001
                existing_accents_map = {}
                existing_accents_hash = {}

        manifest = {}
        if os.path.isfile(PACKS_MANIFEST_PATH):
            try:
                with open(PACKS_MANIFEST_PATH, "r", encoding="utf-8") as fh:
                    loaded = json.load(fh)
                if isinstance(loaded, dict):
                    manifest = loaded
            except Exception:  # noqa: BLE001
                manifest = {}

        old_packs = manifest.get("audioPacks") if isinstance(manifest.get("audioPacks"), dict) else {}
        new_packs = {}
        new_accents_payload = {}
        any_changed = ("audioPack" in manifest) or (not isinstance(manifest.get("audioPacks"), dict))

        for acc in SUPPORTED_AUDIO_ACCENTS:
            entries = per_accent_entries[acc]
            items_map = per_accent_items[acc]
            content_hash = per_accent_hashes[acc]
            count = len(entries)
            base_path = f"packs/audio/{acc}/"
            old_pack = old_packs.get(acc) if isinstance(old_packs.get(acc), dict) else None
            map_changed = existing_accents_map.get(acc) != items_map
            prev_hash = existing_accents_hash.get(acc)
            hash_changed = bool(prev_hash) and (prev_hash != content_hash)
            hash_missing = not prev_hash
            pack_diff = (
                old_pack is None
                or old_pack.get("count") != count
                or old_pack.get("accent") != acc
                or old_pack.get("mapUrl") != "packs/audio-map.json"
                or old_pack.get("basePath") != base_path
            )

            if old_pack and old_pack.get("version"):
                acc_version = _bump_patch_version(old_pack["version"]) if (map_changed or hash_changed) else str(old_pack["version"])
            else:
                acc_version = "1.0.0"

            if map_changed or hash_changed or hash_missing or pack_diff:
                any_changed = True

            new_packs[acc] = {
                "version": acc_version,
                "accent": acc,
                "count": count,
                "mapUrl": "packs/audio-map.json",
                "basePath": base_path,
            }
            new_accents_payload[acc] = {
                "version": acc_version,
                "count": count,
                "basePath": base_path,
                "contentHash": content_hash,
                "items": items_map,
            }

        summary_accents = {
            acc: {
                "version": new_packs[acc]["version"],
                "count": new_packs[acc]["count"],
                "keys": len(per_accent_items[acc]),
            }
            for acc in SUPPORTED_AUDIO_ACCENTS
        }

        if not force_write and not any_changed:
            return {
                "updated": False,
                "count": total_clips,
                "bytes": total_bytes,
                "accents": summary_accents,
            }

        audio_map_payload = {
            "app": "قبس",
            "generatedAt": now_iso,
            "totalClips": total_clips,
            "accents": new_accents_payload,
        }
        _atomic_write_json(PACKS_AUDIO_MAP_PATH, audio_map_payload)

        manifest.pop("audioPack", None)
        manifest["audioPacks"] = new_packs
        _atomic_write_json(PACKS_MANIFEST_PATH, manifest)

        return {
            "updated": True,
            "count": total_clips,
            "bytes": total_bytes,
            "accents": summary_accents,
        }


_SM2_PRIVATE_KEYS = frozenset({
    "status", "inReview", "favorite", "ease", "easeFactor", "interval",
    "reps", "repetitions", "lapses", "nextReview", "lastReview", "due",
    "progress", "sm2", "reviewHistory", "updatedAt"
})


def _sanitize_public_item(sec: str, raw_item) -> dict:
    """Strip any SM-2 / personal progress fields from an item before writing to public-pack.json."""
    if not isinstance(raw_item, dict):
        return None
    clean = {k: v for k, v in raw_item.items() if k not in _SM2_PRIVATE_KEYS}
    if sec == "dialogues":
        if not str(clean.get("title") or "").strip():
            return None
        lines = clean.get("lines")
        if not isinstance(lines, list) or not lines:
            return None
        clean_lines = []
        for line in lines:
            if not isinstance(line, dict) or not str(line.get("en") or "").strip():
                continue
            clean_lines.append({k: v for k, v in line.items() if k not in _SM2_PRIVATE_KEYS})
        if not clean_lines:
            return None
        clean["lines"] = clean_lines
    elif sec == "tenses":
        if not str(clean.get("id") or "").strip():
            return None
        ex = clean.get("examples")
        has_examples = (isinstance(ex, list) and len(ex) > 0) or (isinstance(ex, dict) and len(ex) > 0)
        has_content = any(
            str(clean.get(k) or "").strip()
            for k in ("title", "titleAr", "summaryAr", "en")
        ) or has_examples
        if not has_content:
            return None
    else:
        if not str(clean.get("en") or "").strip():
            return None
    return clean


def _collect_public_audio_stems(clean_items: dict) -> set:
    """Collect sanitized MP3 filename stems for public items only."""
    stems = set()
    for sec in CARD_SECTIONS:
        for it in clean_items.get(sec) or []:
            raw_id = str(it.get("id") or "").strip()
            if raw_id:
                stems.add(_sanitize_audio_id(raw_id, sec[:1]))
            audio_url = str(it.get("audioUrl") or "").strip()
            if audio_url.lower().endswith(".mp3"):
                fname = os.path.basename(audio_url)
                if fname.lower().endswith(".mp3"):
                    stems.add(fname[:-4])
    for dlg in clean_items.get("dialogues") or []:
        raw_id = str(dlg.get("id") or "").strip()
        dlg_stem = _sanitize_audio_id(raw_id, "d") if raw_id else ""
        if dlg_stem:
            stems.add(dlg_stem)
        for idx, line in enumerate(dlg.get("lines") or []):
            if dlg_stem:
                stems.add(f"{dlg_stem}_{idx}")
                stems.add(f"{dlg_stem}_L{idx}")
            line_audio = str(line.get("audioUrl") or "").strip()
            if line_audio.lower().endswith(".mp3"):
                fname = os.path.basename(line_audio)
                if fname.lower().endswith(".mp3"):
                    stems.add(fname[:-4])
    return stems


def publish_public_pack(payload: dict) -> dict:
    """Write selective public archive pack into packs/public-pack.json, bump contentVersion,
    update packs/manifest.json, and reindex public audio clips only."""
    if not isinstance(payload, dict):
        raise ValueError("بيانات الحزمة غير صالحة")
    raw_items = payload.get("items")
    if not isinstance(raw_items, dict):
        raise ValueError("الحقل items مطلوب")

    clean_items = {}
    topics = {}
    counts = {}
    for sec in CONTENT_SECTIONS:
        sec_list = []
        seen_topics = []
        for raw in (raw_items.get(sec) or []):
            cleaned = _sanitize_public_item(sec, raw)
            if cleaned is not None:
                sec_list.append(cleaned)
                t = str(cleaned.get("topic") or "عام").strip() or "عام"
                if t not in seen_topics:
                    seen_topics.append(t)
        clean_items[sec] = sec_list
        topics[sec] = seen_topics
        counts[sec] = len(sec_list)

    total_items = sum(counts.values())
    counts["total"] = total_items
    if total_items <= 0:
        raise ValueError("لا توجد بطاقات محددة للنشر")

    now_iso = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    pack_id = "public-pack"

    with MANIFEST_LOCK:
        manifest = {}
        if os.path.isfile(PACKS_MANIFEST_PATH):
            try:
                with open(PACKS_MANIFEST_PATH, "r", encoding="utf-8") as fh:
                    loaded = json.load(fh)
                if isinstance(loaded, dict):
                    manifest = loaded
            except Exception:  # noqa: BLE001
                manifest = {}

        prev_cv = 0
        try:
            prev_cv = max(prev_cv, int(manifest.get("contentVersion") or 0))
        except (TypeError, ValueError):
            pass
        prev_pack_ver = "1.0.0"
        if os.path.isfile(PUBLIC_PACK_PATH):
            try:
                with open(PUBLIC_PACK_PATH, "r", encoding="utf-8") as fh:
                    old_pack = json.load(fh)
                if isinstance(old_pack, dict):
                    try:
                        prev_cv = max(prev_cv, int(old_pack.get("contentVersion") or 0))
                    except (TypeError, ValueError):
                        pass
                    if old_pack.get("version"):
                        prev_pack_ver = str(old_pack["version"])
            except Exception:  # noqa: BLE001
                pass

        next_cv = prev_cv + 1
        next_pack_ver = _bump_patch_version(prev_pack_ver) if os.path.isfile(PUBLIC_PACK_PATH) else "1.0.0"

        pack_doc = {
            "type": "qabas-content-pack",
            "app": "قبس",
            "packId": pack_id,
            "version": next_pack_ver,
            "contentVersion": next_cv,
            "exportedAt": now_iso,
            "topics": topics,
            "counts": counts,
            "items": clean_items,
        }
        _atomic_write_json(PUBLIC_PACK_PATH, pack_doc)

        packs_list = manifest.get("packs") if isinstance(manifest.get("packs"), list) else []
        entry = {
            "id": pack_id,
            "title": "حزمة الأرشيف العام المختارة",
            "description": "البطاقات والتصنيفات العامة المنشورة من قِبل المالك بدون بيانات التقدّم الشخصي.",
            "version": next_pack_ver,
            "contentVersion": next_cv,
            "itemCount": total_items,
            "url": "packs/public-pack.json",
        }
        updated_list = []
        replaced = False
        for p in packs_list:
            if isinstance(p, dict) and p.get("id") == pack_id:
                updated_list.append(entry)
                replaced = True
            else:
                updated_list.append(p)
        if not replaced:
            updated_list.append(entry)

        manifest["contentVersion"] = next_cv
        manifest["updatedAt"] = now_iso
        manifest["packs"] = updated_list
        _atomic_write_json(PACKS_MANIFEST_PATH, manifest)

    public_stems = _collect_public_audio_stems(clean_items)
    audio_index = reindex_audio_pack(force_write=True, allowed_stems=public_stems)
    log(
        f"published public pack: contentVersion={next_cv}, items={total_items}, "
        f"public_audio_clips={audio_index.get('count', 0)}"
    )
    return {
        "ok": True,
        "packId": pack_id,
        "packUrl": "packs/public-pack.json",
        "version": next_pack_ver,
        "contentVersion": next_cv,
        "counts": counts,
        "audioIndexed": audio_index.get("count", 0),
        "accents": audio_index.get("accents", {}),
    }


def _count_accent_mp3s(accent: str) -> int:
    accent_dir = os.path.join(PACKS_AUDIO_DIR, accent)
    if not os.path.isdir(accent_dir):
        return 0
    total = 0
    try:
        for name in os.listdir(accent_dir):
            if name.lower().endswith(".mp3") and not name.lower().endswith(".bg.tmp"):
                fpath = os.path.join(accent_dir, name)
                if os.path.isfile(fpath) and os.path.getsize(fpath) > 0:
                    total += 1
    except OSError:
        return 0
    return total


def git_publish_cards(allow_empty_tenses: bool = False) -> dict:
    """Reindex audio packs and commit/push packs/ only to GitHub."""
    reindex_audio_pack()
    en_gb_count = _count_accent_mp3s("en-GB")
    en_us_count = _count_accent_mp3s("en-US")

    if not os.path.isfile(PUBLIC_PACK_PATH):
        raise ValueError("ملف packs/public-pack.json غير موجود — جهّز الحزمة العامة أولاً.")

    try:
        with open(PUBLIC_PACK_PATH, "r", encoding="utf-8") as fh:
            pack_doc = json.load(fh)
    except Exception as exc:  # noqa: BLE001
        raise ValueError(f"تعذّرت قراءة packs/public-pack.json: {exc}") from exc

    if not isinstance(pack_doc, dict):
        raise ValueError("بنية ملف packs/public-pack.json غير صالحة.")

    counts = pack_doc.get("counts") if isinstance(pack_doc.get("counts"), dict) else {}
    pack_items = pack_doc.get("items") if isinstance(pack_doc.get("items"), dict) else {}
    total_count = int(counts.get("total") or 0)
    if total_count <= 0:
        total_count = sum(len(pack_items.get(s) or []) for s in CONTENT_SECTIONS if isinstance(pack_items.get(s), list))
    if total_count <= 0:
        raise ValueError("الحزمة العامة فارغة (counts.total = 0) — تم إيقاف الرفع.")

    tenses_count = counts.get("tenses")
    if tenses_count is None:
        tenses_count = len(pack_items.get("tenses") or []) if isinstance(pack_items.get("tenses"), list) else 0
    tenses_count = int(tenses_count or 0)
    if tenses_count == 0 and not allow_empty_tenses:
        raise ValueError("عدد بطاقات القواعد (tenses) يساوي 0 — تم منع الرفع لمنع فقدان القواعد.")

    def _run_git(cmd):
        return subprocess.run(
            cmd,
            cwd=BASE_DIR,
            shell=False,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
        )

    approved_paths = [
        "packs/manifest.json",
        "packs/public-pack.json",
        "packs/audio-map.json",
        "packs/audio/en-GB",
        "packs/audio/en-US",
    ]

    try:
        status_proc = _run_git(["git", "status", "--porcelain", "--", *approved_paths])
        if status_proc.returncode != 0:
            err = (status_proc.stderr or status_proc.stdout or "").strip()
            raise RuntimeError(f"فشل فحص حالة Git في packs/: {err or 'خطأ غير معروف'}")

        if not (status_proc.stdout or "").strip():
            return {
                "ok": True,
                "skipped": True,
                "commitHash": "",
                "enGBCount": en_gb_count,
                "enUSCount": en_us_count,
                "message": "لا توجد تغييرات جديدة في packs/ للرفع إلى GitHub.",
            }

        add_proc = _run_git(["git", "add", "-A", "--", *approved_paths])
        if add_proc.returncode != 0:
            err = (add_proc.stderr or add_proc.stdout or "").strip()
            raise RuntimeError(f"فشل تجهيز ملفات packs/ عبر git add: {err or 'خطأ غير معروف'}")

        commit_proc = _run_git(["git", "commit", "-m", "Publish updated cards and en-GB/en-US audio"])
        if commit_proc.returncode != 0:
            combined = f"{commit_proc.stdout or ''}\n{commit_proc.stderr or ''}".strip()
            if "nothing to commit" in combined.lower():
                return {
                    "ok": True,
                    "skipped": True,
                    "commitHash": "",
                    "enGBCount": en_gb_count,
                    "enUSCount": en_us_count,
                    "message": "لا توجد تغييرات جديدة في packs/ للرفع إلى GitHub.",
                }
            raise RuntimeError(f"فشل حفظ التعديلات (git commit): {combined or 'خطأ غير معروف'}")

        rev_proc = _run_git(["git", "rev-parse", "--short", "HEAD"])
        commit_hash = (rev_proc.stdout or "").strip() if rev_proc.returncode == 0 else ""

        push_proc = _run_git(["git", "push"])
        if push_proc.returncode != 0:
            err = (push_proc.stderr or push_proc.stdout or "").strip()
            raise RuntimeError(f"فشل الدفع إلى GitHub (git push): {err or 'تحقق من الاتصال وصلاحيات Git'}")

        log(
            f"git-publish-cards succeeded: commit={commit_hash}, "
            f"en-GB={en_gb_count}, en-US={en_us_count}"
        )
        return {
            "ok": True,
            "skipped": False,
            "commitHash": commit_hash,
            "enGBCount": en_gb_count,
            "enUSCount": en_us_count,
            "message": f"تم الرفع إلى GitHub بنجاح ✓ (commit: {commit_hash})",
        }
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("انتهت مهلة تنفيذ أمر Git (60 ثانية) — تحقق من الاتصال بالإنترنت ثم أعد المحاولة.") from exc
    except FileNotFoundError as exc:
        raise RuntimeError("أداة Git غير مثبّتة أو غير متاحة في PATH.") from exc


def _generate_missing_audio_for_sync_state():
    """Inspect sync_state.json and quietly synthesize any missing MP3 files via edge-tts."""
    with SYNC_LOCK:
        state = _load_sync_state_unlocked()

    jobs, ready_links = _collect_sync_audio_plan(state.get("items") or {})
    if ready_links:
        try:
            _apply_ready_audio_links(ready_links)
        except Exception as exc:  # noqa: BLE001
            log(f"background audio link update error: {exc}")

    if not jobs:
        return

    try:
        import edge_tts as _check_edge_tts  # noqa: F401
    except ImportError as exc:
        log(f"background audio skipped (edge-tts not installed): {exc}")
        return

    try:
        completed_links, failed_count, last_error = asyncio.run(_synthesize_bg_jobs_async(jobs))
    except Exception as exc:  # noqa: BLE001
        log(f"background audio synthesis failed quietly: {exc}")
        return

    if completed_links:
        try:
            _apply_ready_audio_links(completed_links)
        except Exception as exc:  # noqa: BLE001
            log(f"background audio post-save link error: {exc}")
        try:
            idx_res = reindex_audio_pack()
            if idx_res.get("updated"):
                log(
                    f"audio packs reindexed: total_clips={idx_res['count']}, "
                    f"accents={idx_res['accents']}"
                )
        except Exception as exc:  # noqa: BLE001
            log(f"audio pack reindex error: {exc}")

    if completed_links or failed_count:
        msg = f"background audio pass: generated={len(completed_links)}, failed={failed_count}, total_missing={len(jobs)}"
        if failed_count and last_error:
            msg += f" (last_error={last_error[:160]})"
        log(msg)


def _background_sync_audio_worker():
    """Single-flight background worker protected by AUDIO_GEN_LOCK."""
    global _audio_rescan_pending
    if not AUDIO_GEN_LOCK.acquire(blocking=False):
        return
    try:
        while True:
            with _AUDIO_RESCAN_LOCK:
                _audio_rescan_pending = False
            _generate_missing_audio_for_sync_state()
            with _AUDIO_RESCAN_LOCK:
                if not _audio_rescan_pending:
                    break
    except Exception as exc:  # noqa: BLE001
        log(f"background audio worker error: {exc}")
    finally:
        AUDIO_GEN_LOCK.release()
        with _AUDIO_RESCAN_LOCK:
            still_pending = _audio_rescan_pending
        if still_pending and not AUDIO_GEN_LOCK.locked():
            try:
                threading.Thread(
                    target=_background_sync_audio_worker,
                    name="qabas-bg-audio-gen",
                    daemon=True,
                ).start()
            except Exception:  # noqa: BLE001
                pass


def trigger_background_sync_audio():
    """Disabled: flat root packs/audio/*.mp3 generation is retired in favor of explicit en-GB/en-US audio packs."""
    return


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
        elif path == "/audio/status":
            qs = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            req_acc = (qs.get("accent") or [None])[0]
            target_accents = [req_acc] if req_acc in SUPPORTED_AUDIO_ACCENTS else list(SUPPORTED_AUDIO_ACCENTS)
            accents_data = {}
            for acc in target_accents:
                entries = _list_valid_audio_mp3s(acc)
                items_map = _build_audio_map_items(entries, acc)
                accents_data[acc] = {
                    "count": len(entries),
                    "keys": sorted(items_map.keys()),
                }
            self._json(200, {"ok": True, "accents": accents_data})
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
        elif path == "/audio/reindex":
            try:
                res = reindex_audio_pack()
                self._json(200, {"ok": True, "count": res.get("count", 0), "updated": bool(res.get("updated"))})
            except Exception as exc:  # noqa: BLE001
                self._json(500, {"ok": False, "error": str(exc)[:200]})
        elif path == "/sync":
            self._handle_sync()
        elif path == "/publish-pack":
            self._handle_publish_pack()
        elif path == "/git-publish-cards":
            self._handle_git_publish_cards()
        elif path == "/imports/ack":
            try:
                data = self._read_json_body()
                moved, rejected = ack_imports(data.get("files") if isinstance(data, dict) else None)
                self._json(200, {"moved": moved, "rejected": rejected})
            except Exception as exc:  # noqa: BLE001
                self._json(400, {"error": str(exc)})
        else:
            self._send(404)

    def _get_client_ip(self) -> str:
        try:
            if isinstance(self.client_address, (tuple, list)) and self.client_address:
                return str(self.client_address[0] or "unknown")
        except Exception:  # noqa: BLE001
            pass
        return "unknown"

    def _verify_request_pin(self, data: dict) -> bool:
        client_ip = self._get_client_ip()
        retry_after = check_pin_rate_limit(client_ip)
        if retry_after > 0:
            mins = max(1, (retry_after + 59) // 60)
            self._json(
                429,
                {
                    "ok": False,
                    "error": "rate_limited",
                    "retryAfterSeconds": retry_after,
                    "message": f"تم حظر المحاولات مؤقتاً لمدة 10 دقائق بعد 5 محاولات خاطئة. حاول بعد {mins} دقيقة.",
                },
            )
            return False

        header_pin = self.headers.get("X-Qabas-Pin")
        candidate_pin = header_pin if header_pin is not None else data.get("pin")
        if not verify_sync_pin(candidate_pin):
            remaining, lockout_sec = record_pin_failure(client_ip)
            if lockout_sec > 0:
                log(f"PIN rate limit triggered for {client_ip} ({lockout_sec}s)")
                self._json(
                    429,
                    {
                        "ok": False,
                        "error": "rate_limited",
                        "retryAfterSeconds": lockout_sec,
                        "message": "تم حظر المحاولات مؤقتاً لمدة 10 دقائق بعد 5 محاولات خاطئة متتالية.",
                    },
                )
            else:
                self._json(
                    401,
                    {
                        "ok": False,
                        "error": "invalid_pin",
                        "remainingAttempts": remaining,
                        "message": f"رمز PIN غير صحيح (المحاولات المتبقية: {remaining})",
                    },
                )
            return False

        clear_pin_failures(client_ip)
        return True

    def _handle_sync(self):
        try:
            data = self._read_json_body()
            if not isinstance(data, dict):
                self._json(400, {"ok": False, "error": "invalid_json", "message": "بيانات المزامنة غير صالحة"})
                return
            if not self._verify_request_pin(data):
                return
            merged = merge_with_local_sync_state(data)
            self._json(200, merged)
            trigger_background_sync_audio()
        except Exception as exc:  # noqa: BLE001
            log(f"sync error: {exc}")
            self._json(400, {"ok": False, "error": "sync_failed", "message": str(exc)[:200]})

    def _handle_publish_pack(self):
        try:
            data = self._read_json_body()
            if not isinstance(data, dict):
                self._json(400, {"ok": False, "error": "invalid_json", "message": "بيانات الحزمة غير صالحة"})
                return
            if not self._verify_request_pin(data):
                return
            result = publish_public_pack(data)
            self._json(200, result)
        except Exception as exc:  # noqa: BLE001
            log(f"publish-pack error: {exc}")
            self._json(400, {"ok": False, "error": "publish_failed", "message": str(exc)[:200]})

    def _handle_git_publish_cards(self):
        try:
            data = self._read_json_body()
            if not isinstance(data, dict):
                data = {}
            if not self._verify_request_pin(data):
                return
            allow_empty_tenses = bool(data.get("allowEmptyTenses"))
            result = git_publish_cards(allow_empty_tenses=allow_empty_tenses)
            self._json(200, result)
        except Exception as exc:  # noqa: BLE001
            log(f"git-publish-cards error: {exc}")
            self._json(400, {"ok": False, "error": "git_publish_failed", "message": str(exc)[:240]})

    def _handle_tts(self):
        try:
            data = self._read_json_body()
            text = (data.get("text") or "").strip()
            accent = data.get("accent") or "en-GB"
            voice = (data.get("voice") or DEFAULT_VOICES.get(accent, DEFAULT_VOICES["en-GB"])).strip()
            rate = (data.get("rate") or "+0%").strip()
            card_id = str(data.get("cardId") or "").strip()
            save_to_disk = bool(data.get("saveToDisk")) or bool(card_id)
            if not text:
                raise ValueError("Text is required")
            mp3_bytes = asyncio.run(synthesize_mp3(text, voice, rate))
            if save_to_disk and card_id and accent in SUPPORTED_AUDIO_ACCENTS and mp3_bytes:
                stem = _sanitize_audio_id(card_id).lstrip(".")
                if stem:
                    target_dir = os.path.abspath(os.path.join(PACKS_AUDIO_DIR, accent))
                    os.makedirs(target_dir, exist_ok=True)
                    final_path = os.path.abspath(os.path.join(target_dir, f"{stem}.mp3"))
                    if final_path.startswith(target_dir + os.sep):
                        tmp_path = final_path + ".bg.tmp"
                        with open(tmp_path, "wb") as fh:
                            fh.write(mp3_bytes)
                        os.replace(tmp_path, final_path)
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
    parser.add_argument("--reindex-audio", action="store_true", help="Rebuild packs/audio-map.json and update packs/manifest.json audioPack metadata, then exit")
    args = parser.parse_args(argv)

    if args.reindex_audio:
        res = reindex_audio_pack()
        print(json.dumps(res, ensure_ascii=False))
        return 0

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
