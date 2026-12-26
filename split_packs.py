#!/usr/bin/env python3
"""Split packs/public-pack.json into (section x CEFR level) packs under packs/split/
and update packs/manifest.json with schemaVersion=2, audioBaseUrl, and splitPacks.

Re-runnable whenever packs/public-pack.json expands. Never modifies packs/public-pack.json.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PACKS_DIR = ROOT / "packs"
PUBLIC_PACK_PATH = PACKS_DIR / "public-pack.json"
MANIFEST_PATH = PACKS_DIR / "manifest.json"
SPLIT_DIR = PACKS_DIR / "split"

SECTIONS = ("sentences", "words", "tenses", "dialogues")
LEVELS = ("A1", "A2", "B1", "B2", "C1")


def split_public_pack(
    public_pack_path: Path = PUBLIC_PACK_PATH,
    split_dir: Path = SPLIT_DIR,
    manifest_path: Path = MANIFEST_PATH,
) -> list[dict]:
    with public_pack_path.open("r", encoding="utf-8") as fh:
        pub = json.load(fh)

    items_by_section = pub.get("items") or {}
    version = str(pub.get("version") or "1.0.0").strip()
    content_version = pub.get("contentVersion")
    exported_at = pub.get("exportedAt") or ""
    app_name = pub.get("app") or "قبس"

    split_dir.mkdir(parents=True, exist_ok=True)

    generated_files: set[str] = set()
    split_packs_meta: list[dict] = []

    for section in SECTIONS:
        sec_items = items_by_section.get(section) or []
        buckets: dict[str, list[dict]] = {lvl: [] for lvl in LEVELS}

        for item in sec_items:
            if not isinstance(item, dict):
                continue
            lvl = str(item.get("level") or "").strip().upper()
            if lvl not in buckets:
                raise ValueError(
                    f"Unexpected CEFR level {lvl!r} in section={section} id={item.get('id')!r}"
                )
            buckets[lvl].append(item)

        for lvl in LEVELS:
            arr = buckets[lvl]
            if not arr:
                continue  # skip 0-item files

            pack_id = f"{section}-{lvl.lower()}"
            filename = f"{pack_id}.json"
            rel_file = f"packs/split/{filename}"
            out_path = split_dir / filename

            payload = {
                "type": "qabas-content-pack",
                "app": app_name,
                "packId": pack_id,
                "section": section,
                "level": lvl,
                "version": version,
                "contentVersion": content_version,
                "exportedAt": exported_at,
                "counts": {
                    section: len(arr),
                    "total": len(arr),
                },
                "items": {
                    section: arr,
                },
            }

            encoded = (json.dumps(payload, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
            out_path.write_bytes(encoded)
            generated_files.add(filename)

            split_packs_meta.append(
                {
                    "id": pack_id,
                    "section": section,
                    "level": lvl,
                    "file": rel_file,
                    "itemCount": len(arr),
                    "sizeBytes": len(encoded),
                    "version": version,
                }
            )

    # Remove stale split JSON files if any
    for existing in split_dir.glob("*.json"):
        if existing.name not in generated_files:
            existing.unlink()

    # Update packs/manifest.json preserving public-pack and audioPacks
    with manifest_path.open("r", encoding="utf-8") as fh:
        manifest = json.load(fh)

    existing_audio_base = manifest.get("audioBaseUrl", "")
    manifest["schemaVersion"] = 2
    manifest["audioBaseUrl"] = existing_audio_base if isinstance(existing_audio_base, str) else ""
    manifest["splitPacks"] = split_packs_meta

    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    return split_packs_meta


def verify_split_packs(
    public_pack_path: Path = PUBLIC_PACK_PATH,
    split_dir: Path = SPLIT_DIR,
    manifest_path: Path = MANIFEST_PATH,
) -> dict:
    with public_pack_path.open("r", encoding="utf-8") as fh:
        pub = json.load(fh)
    with manifest_path.open("r", encoding="utf-8") as fh:
        manifest = json.load(fh)

    pub_ids: list[str] = []
    pub_sec = Counter()
    pub_lvl = Counter()
    for s in SECTIONS:
        for it in (pub.get("items") or {}).get(s) or []:
            pub_sec[s] += 1
            pub_lvl[str(it.get("level") or "").strip().upper()] += 1
            pub_ids.append(str(it.get("id")))

    split_files = sorted(split_dir.glob("*.json"))
    split_ids: list[str] = []
    split_sec = Counter()
    split_lvl = Counter()
    for fp in split_files:
        with fp.open("r", encoding="utf-8") as fh:
            data = json.load(fh)
        items_obj = data.get("items") or {}
        for s in SECTIONS:
            for it in items_obj.get(s) or []:
                split_sec[s] += 1
                split_lvl[str(it.get("level") or "").strip().upper()] += 1
                split_ids.append(str(it.get("id")))

    assert len(split_ids) == len(set(split_ids)), "Duplicate IDs found in split packs!"
    assert set(split_ids) == set(pub_ids), "Mismatch between public-pack IDs and split pack IDs!"
    assert split_sec == pub_sec, f"Section counts mismatch: {split_sec} != {pub_sec}"
    assert split_lvl == pub_lvl, f"Level counts mismatch: {split_lvl} != {pub_lvl}"
    assert manifest.get("schemaVersion") == 2, "manifest.schemaVersion != 2"
    assert isinstance(manifest.get("audioBaseUrl"), str), "manifest.audioBaseUrl missing"
    assert len(manifest.get("splitPacks") or []) == len(split_files), "manifest.splitPacks count mismatch"

    return {
        "files": len(split_files),
        "total": len(split_ids),
        "sections": dict(split_sec),
        "levels": {lvl: split_lvl[lvl] for lvl in LEVELS},
    }


if __name__ == "__main__":
    split_public_pack()
    summary = verify_split_packs()
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    sys.exit(0)
