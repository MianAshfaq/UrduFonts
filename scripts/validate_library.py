#!/usr/bin/env python3
"""Validate the generated UrduFonts library and all referenced assets."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    errors: list[str] = []
    fonts = json.loads((ROOT / "data" / "fonts.json").read_text(encoding="utf-8"))
    required = ("css", "download", "woff", "woff2", "preview")
    seen: set[str] = set()

    for item in fonts:
        if item["slug"] in seen:
            errors.append(f"Duplicate slug: {item['slug']}")
        seen.add(item["slug"])
        for key in required:
            path = ROOT / item[key]
            if not path.is_file() or path.stat().st_size == 0:
                errors.append(f"Missing {key}: {item[key]}")
        for key in ("download", "woff", "woff2"):
            path = ROOT / item[key]
            if not path.is_file():
                continue
            try:
                font = TTFont(path, lazy=True)
                font.close()
            except Exception as exc:
                errors.append(f"Unreadable {key} {item[key]}: {exc}")
        css_text = (ROOT / item["css"]).read_text(encoding="utf-8")
        for key in ("download", "woff", "woff2"):
            filename = Path(item[key]).name
            if filename not in css_text:
                errors.append(f"CSS {item['css']} does not reference {filename}")

    expected_groups = [chr(code) for code in range(ord("A"), ord("Z") + 1)] + ["Other"]
    for group in expected_groups:
        if not (ROOT / "css" / f"{group}.css").is_file():
            errors.append(f"Missing alphabetical stylesheet: css/{group}.css")

    all_css = (ROOT / "css" / "all.css").read_text(encoding="utf-8")
    if all_css.count("@font-face") != len(fonts):
        errors.append("all.css declaration count does not match fonts.json")

    if errors:
        print("VALIDATION FAILED")
        print("\n".join(f"- {error}" for error in errors))
        return 1
    print(f"VALIDATION PASSED: {len(fonts)} fonts, {len(fonts) * 3} binaries, {len(fonts)} preview pages")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

