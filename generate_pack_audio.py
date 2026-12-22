#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pre-generate lightweight Microsoft Neural MP3 audio for Qabas cards & dialogues.

- Reads starter items & dialogues from js/data.js (STARTER_ITEMS) without rewriting js/data.js.
- Reads downloadable pack items & dialogues from packs/starter-pack.json.
- Uses edge-tts to synthesize deterministic MP3 files in packs/audio/:
    * Cards:          packs/audio/<id>.mp3
    * Card examples:  packs/audio/<id>_ex<index>.mp3
    * Dialogue lines: packs/audio/<dialogueId>_<lineIndex>.mp3
- Skips already-generated non-empty MP3 files unless --force is passed.
- Distributes authentic Microsoft Multilingual Neural voices by speaker gender (natural +0Hz pitch):
    * male    -> en-US-AndrewMultilingualNeural, en-US-BrianMultilingualNeural
    * female  -> en-US-AvaMultilingualNeural, en-US-EmmaMultilingualNeural
    * unknown -> alternates male & female voices per unique speaker in the dialogue
- Updates audioUrl fields in packs/starter-pack.json and writes packs/audio-map.json for STARTER_ITEMS.
"""
import argparse
import asyncio
import json
import os
import re
import sys
import time

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts is not installed. Run: pip install edge-tts")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_JS_PATH = os.path.join(BASE_DIR, "js", "data.js")
STARTER_PACK_PATH = os.path.join(BASE_DIR, "packs", "starter-pack.json")
AUDIO_MAP_PATH = os.path.join(BASE_DIR, "packs", "audio-map.json")
AUDIO_DIR = os.path.join(BASE_DIR, "packs", "audio")

DEFAULT_CARD_VOICE = "en-US-AvaMultilingualNeural"
MALE_VOICES = [
    "en-US-AndrewMultilingualNeural",
    "en-US-BrianMultilingualNeural",
]
FEMALE_VOICES = [
    "en-US-AvaMultilingualNeural",
    "en-US-EmmaMultilingualNeural",
]


def sanitize_id(raw: str, prefix: str = "c") -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_.-]", "_", str(raw or "").strip())
    return cleaned or f"{prefix}_item"


def normalize_gender(raw) -> str:
    g = str(raw or "").strip().lower()
    if g in ("male", "m"):
        return "male"
    if g in ("female", "f"):
        return "female"
    return "unknown"


def speaker_key(line: dict) -> str:
    s = str(line.get("speaker") or "").strip()
    if s:
        return s
    n = str(line.get("name") or "").strip()
    return n or "A"


def extract_starter_items_from_data_js(js_path: str) -> dict:
    """Safely parse `const STARTER_ITEMS = { ... };` from js/data.js into a Python dict."""
    with open(js_path, "r", encoding="utf-8") as fh:
        src = fh.read()

    m = re.search(r"\bconst\s+STARTER_ITEMS\s*=\s*\{", src)
    if not m:
        raise ValueError("Could not locate `const STARTER_ITEMS = {` in js/data.js")

    start_brace = src.find("{", m.start())
    # Scan balanced braces respecting JS strings and comments
    i, n = start_brace, len(src)
    depth = 0
    end_brace = -1
    while i < n:
        c = src[i]
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            nl = src.find("\n", i + 2)
            i = n if nl == -1 else nl + 1
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            end_c = src.find("*/", i + 2)
            i = n if end_c == -1 else end_c + 2
            continue
        if c in ("'", '"'):
            q = c
            i += 1
            while i < n:
                if src[i] == "\\":
                    i += 2
                    continue
                if src[i] == q:
                    i += 1
                    break
                i += 1
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                end_brace = i
                break
        i += 1

    if end_brace == -1:
        raise ValueError("Unbalanced braces in STARTER_ITEMS inside js/data.js")

    js_obj = src[start_brace : end_brace + 1]
    json_str = _js_object_literal_to_json(js_obj)
    return json.loads(json_str)


def _js_object_literal_to_json(js_text: str) -> str:
    """Convert a pure-data JS object literal (single/double quotes, unquoted keys, trailing commas) to JSON."""
    out = []
    i, n = 0, len(js_text)
    while i < n:
        c = js_text[i]
        # Strip comments
        if c == "/" and i + 1 < n and js_text[i + 1] == "/":
            nl = js_text.find("\n", i + 2)
            i = n if nl == -1 else nl + 1
            continue
        if c == "/" and i + 1 < n and js_text[i + 1] == "*":
            end_c = js_text.find("*/", i + 2)
            i = n if end_c == -1 else end_c + 2
            continue
        # Strings
        if c in ("'", '"'):
            q = c
            i += 1
            chars = []
            while i < n:
                ch = js_text[i]
                if ch == "\\":
                    if i + 1 < n:
                        nxt = js_text[i + 1]
                        if nxt == "'":
                            chars.append("'")
                        elif nxt == '"':
                            chars.append('\\"')
                        else:
                            chars.append("\\" + nxt)
                        i += 2
                        continue
                if ch == q:
                    i += 1
                    break
                if ch == '"':
                    chars.append('\\"')
                elif ch == "\n":
                    chars.append("\\n")
                elif ch == "\r":
                    chars.append("\\r")
                elif ch == "\t":
                    chars.append("\\t")
                else:
                    chars.append(ch)
                i += 1
            out.append('"' + "".join(chars) + '"')
            continue
        # Identifiers (unquoted keys vs true/false/null)
        if c.isalpha() or c in ("_", "$"):
            j = i + 1
            while j < n and (js_text[j].isalnum() or js_text[j] in ("_", "$")):
                j += 1
            ident = js_text[i:j]
            k = j
            while k < n and js_text[k].isspace():
                k += 1
            if k < n and js_text[k] == ":":
                out.append(f'"{ident}"')
            else:
                out.append(ident)
            i = j
            continue
        out.append(c)
        i += 1

    joined = "".join(out)
    # Remove trailing commas before } or ]
    joined = re.sub(r",(\s*[}\]])", r"\1", joined)
    return joined


def assign_dialogue_voices(lines: list) -> dict:
    """Map each unique speaker key in a dialogue to a distinct Microsoft Neural voice."""
    speakers = []
    by_key = {}
    for line in lines or []:
        if not isinstance(line, dict):
            continue
        k = speaker_key(line)
        g = normalize_gender(line.get("gender"))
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
            voice_map[sp["key"]] = MALE_VOICES[male_idx % len(MALE_VOICES)]
            male_idx += 1
        elif g == "female":
            voice_map[sp["key"]] = FEMALE_VOICES[female_idx % len(FEMALE_VOICES)]
            female_idx += 1
        else:
            # Alternate male and female voices across unspecified speakers
            if unknown_turn % 2 == 0:
                voice_map[sp["key"]] = MALE_VOICES[male_idx % len(MALE_VOICES)]
                male_idx += 1
            else:
                voice_map[sp["key"]] = FEMALE_VOICES[female_idx % len(FEMALE_VOICES)]
                female_idx += 1
            unknown_turn += 1

    return voice_map


def collect_jobs_from_sections(sections: dict, update_in_place: bool, audio_map: dict, jobs_by_rel: dict):
    """Collect synthesis jobs from a {sentences, words, tenses, dialogues} dict."""
    for sec in ("sentences", "words", "tenses"):
        for card in sections.get(sec) or []:
            if not isinstance(card, dict):
                continue
            text = str(card.get("en") or "").strip()
            cid = sanitize_id(card.get("id"), sec[0])
            if not text or not cid:
                continue
            rel_url = f"packs/audio/{cid}.mp3"
            audio_map[cid] = rel_url
            if update_in_place:
                card["audioUrl"] = rel_url
            jobs_by_rel[rel_url] = {"rel_url": rel_url, "text": text, "voice": DEFAULT_CARD_VOICE}

            examples = card.get("examples")
            if isinstance(examples, list) and examples:
                ex_urls = []
                for ex_idx, ex_raw in enumerate(examples):
                    ex_text = str(ex_raw or "").strip()
                    if not ex_text:
                        ex_urls.append("")
                        continue
                    ex_id = f"{cid}_ex{ex_idx}"
                    ex_rel = f"packs/audio/{ex_id}.mp3"
                    audio_map[ex_id] = ex_rel
                    ex_urls.append(ex_rel)
                    jobs_by_rel[ex_rel] = {"rel_url": ex_rel, "text": ex_text, "voice": DEFAULT_CARD_VOICE}
                if update_in_place:
                    card["exampleAudioUrls"] = ex_urls

    for dlg in sections.get("dialogues") or []:
        if not isinstance(dlg, dict):
            continue
        did = sanitize_id(dlg.get("id"), "d")
        lines = dlg.get("lines") or []
        voice_map = assign_dialogue_voices(lines)
        for line_idx, line in enumerate(lines):
            if not isinstance(line, dict):
                continue
            l_text = str(line.get("en") or "").strip()
            if not l_text:
                continue
            sp_key = speaker_key(line)
            voice = voice_map.get(sp_key, DEFAULT_CARD_VOICE)
            rel_url = f"packs/audio/{did}_{line_idx}.mp3"
            # Register both <dlgId>_L<idx> (app runtime cardId) and <dlgId>_<idx> in audio-map.json
            audio_map[f"{did}_L{line_idx}"] = rel_url
            audio_map[f"{did}_{line_idx}"] = rel_url
            if update_in_place:
                line["audioUrl"] = rel_url
            jobs_by_rel[rel_url] = {"rel_url": rel_url, "text": l_text, "voice": voice}


async def synthesize_one(sem: asyncio.Semaphore, job: dict, force: bool, stats: dict):
    rel_url = job["rel_url"]
    out_path = os.path.join(BASE_DIR, *rel_url.split("/"))
    if not force and os.path.isfile(out_path) and os.path.getsize(out_path) > 0:
        stats["skipped"] += 1
        return

    tmp_path = out_path + ".tmp"
    async with sem:
        for attempt in range(3):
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
                    stats["generated"] += 1
                    print(f"[OK] {rel_url}  ({job['voice']})")
                    return
                raise RuntimeError("Empty MP3 output")
            except Exception as exc:  # noqa: BLE001
                for candidate in (tmp_path, out_path):
                    if candidate == tmp_path and os.path.isfile(candidate):
                        try:
                            os.remove(candidate)
                        except OSError:
                            pass
                if attempt == 2:
                    stats["failed"] += 1
                    print(f"[ERR] {rel_url} ({job['voice']}): {exc}")
                else:
                    await asyncio.sleep(1.2 * (attempt + 1))


async def async_main() -> int:
    parser = argparse.ArgumentParser(description="Pre-generate edge-tts MP3 audio for Qabas packs & starter items.")
    parser.add_argument("--force", action="store_true", help="Re-generate MP3 files even if they already exist.")
    parser.add_argument("--concurrency", type=int, default=4, help="Parallel edge-tts tasks (default: 4).")
    args = parser.parse_args()

    os.makedirs(AUDIO_DIR, exist_ok=True)

    starter_items = extract_starter_items_from_data_js(DATA_JS_PATH)
    with open(STARTER_PACK_PATH, "r", encoding="utf-8") as fh:
        starter_pack = json.load(fh)

    audio_map = {}
    jobs_by_rel = {}

    collect_jobs_from_sections(starter_items, update_in_place=False, audio_map=audio_map, jobs_by_rel=jobs_by_rel)
    pack_sections = starter_pack.get("items") if isinstance(starter_pack.get("items"), dict) else starter_pack
    collect_jobs_from_sections(pack_sections, update_in_place=True, audio_map=audio_map, jobs_by_rel=jobs_by_rel)

    jobs = list(jobs_by_rel.values())
    stats = {"generated": 0, "skipped": 0, "failed": 0}
    sem = asyncio.Semaphore(max(1, args.concurrency))

    t0 = time.time()
    print(f"Starting edge-tts audio check/generation for {len(jobs)} clips (force={args.force})...")
    await asyncio.gather(*(synthesize_one(sem, j, args.force, stats) for j in jobs))

    # Persist updated packs/starter-pack.json with audioUrl fields
    with open(STARTER_PACK_PATH, "w", encoding="utf-8") as fh:
        json.dump(starter_pack, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    # Persist packs/audio-map.json for STARTER_ITEMS (and fast ID lookup)
    audio_map_payload = {
        "app": "قبس",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "totalClips": len(jobs),
        "items": audio_map,
    }
    with open(AUDIO_MAP_PATH, "w", encoding="utf-8") as fh:
        json.dump(audio_map_payload, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    total_bytes = 0
    mp3_files = [f for f in os.listdir(AUDIO_DIR) if f.lower().endswith(".mp3")]
    for fname in mp3_files:
        fpath = os.path.join(AUDIO_DIR, fname)
        if os.path.isfile(fpath):
            total_bytes += os.path.getsize(fpath)
    total_mb = total_bytes / (1024 * 1024)
    elapsed = time.time() - t0

    print("-" * 58)
    print(f"Summary ({elapsed:.1f}s):")
    print(f"  Newly generated : {stats['generated']}")
    print(f"  Skipped existing: {stats['skipped']}")
    print(f"  Failed          : {stats['failed']}")
    print(f"  Total MP3 files : {len(mp3_files)} in packs/audio/")
    print(f"  Total MP3 size  : {total_mb:.2f} MB ({total_bytes:,} bytes)")
    print("-" * 58)

    return 1 if stats["failed"] > 0 else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(async_main()))
