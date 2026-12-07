#!/usr/bin/env python3
"""Validate that the project asset manifest matches actual files.

Uses only the Python standard library. Run from the project root:
    python tools/validate_project_assets.py
This verifies file presence, byte counts, SHA-256 hashes and SVG XML parsing.
It does not validate visual quality, copyright ownership, GLB internals or runtime use.
"""
from __future__ import annotations

import hashlib
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "public" / "assets" / "asset-manifest.json"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    if not MANIFEST.is_file():
        print(f"FAIL: manifest not found: {MANIFEST.relative_to(ROOT)}")
        return 1
    try:
        payload = json.loads(MANIFEST.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"FAIL: cannot read manifest: {exc}")
        return 1
    assets = payload.get("assets")
    if not isinstance(assets, list):
        print("FAIL: manifest 'assets' must be an array")
        return 1

    errors: list[str] = []
    seen: set[str] = set()
    for entry in assets:
        if not isinstance(entry, dict):
            errors.append("manifest entry is not an object")
            continue
        asset_id = entry.get("assetId")
        rel = entry.get("path")
        if not isinstance(asset_id, str) or not asset_id:
            errors.append("entry has missing assetId")
            continue
        if asset_id in seen:
            errors.append(f"duplicate assetId: {asset_id}")
        seen.add(asset_id)
        if not isinstance(rel, str) or not rel or Path(rel).is_absolute() or ".." in Path(rel).parts:
            errors.append(f"{asset_id}: unsafe or missing relative path")
            continue
        path = (ROOT / rel).resolve()
        if ROOT.resolve() not in path.parents:
            errors.append(f"{asset_id}: path escapes project root")
            continue
        if not path.is_file():
            errors.append(f"{asset_id}: file missing: {rel}")
            continue
        actual_bytes = path.stat().st_size
        if entry.get("fileBytes") != actual_bytes:
            errors.append(f"{asset_id}: byte count mismatch (manifest {entry.get('fileBytes')}, actual {actual_bytes})")
        expected_hash = entry.get("sha256")
        if not isinstance(expected_hash, str) or expected_hash != sha256(path):
            errors.append(f"{asset_id}: SHA-256 mismatch")
        if path.suffix.lower() == ".svg":
            try:
                ET.parse(path)
            except ET.ParseError as exc:
                errors.append(f"{asset_id}: invalid SVG XML: {exc}")

    if errors:
        for error in errors:
            print(f"FAIL: {error}")
        print(f"\nAsset validation failed: {len(errors)} issue(s), {len(assets)} manifest entries.")
        return 1
    print(f"PASS: {len(assets)} assets exist; byte counts and SHA-256 hashes match; SVG XML parses.")
    print("Note: this does not certify licensing, visual quality, GLB quality or browser runtime behaviour.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
