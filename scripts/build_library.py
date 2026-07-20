#!/usr/bin/env python3
"""Build the UrduFonts static font library from a directory of TTF files."""

from __future__ import annotations

import argparse
import html
import json
import re
import shutil
import sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import quote

import brotli
from fontTools.ttLib import TTFont
from fontTools.ttLib import woff2
from fontTools.ttLib.woff2 import WOFF2FlavorData


ROOT = Path(__file__).resolve().parents[1]
GROUPS = [chr(code) for code in range(ord("A"), ord("Z") + 1)] + ["Other"]

# FontTools defaults to Brotli quality 11, which can take many minutes on large
# Nastaleeq fonts. Quality 5 keeps good web compression with predictable build
# times and produces fully standard WOFF2 files.
_brotli_compress = brotli.compress


def _balanced_brotli(data: bytes, *args: object, **kwargs: object) -> bytes:
    kwargs.setdefault("quality", 5)
    return _brotli_compress(data, *args, **kwargs)


woff2.brotli.compress = _balanced_brotli


def safe_name(value: str, fallback: str = "Font") -> str:
    value = re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")
    return value or fallback


def name_record(font: TTFont, name_id: int) -> str | None:
    table = font["name"]
    preferred = sorted(
        (record for record in table.names if record.nameID == name_id),
        key=lambda record: (
            record.platformID != 3,
            record.langID not in (0x409, 0),
        ),
    )
    for record in preferred:
        try:
            text = record.toUnicode().strip().replace("\x00", "")
        except Exception:
            continue
        if text:
            return text
    return None


def metadata(source: Path) -> dict[str, object]:
    font = TTFont(source, lazy=True)
    try:
        family = name_record(font, 16) or name_record(font, 1) or source.stem
        subfamily = name_record(font, 17) or name_record(font, 2) or "Regular"
        full_name = name_record(font, 4) or family
        version = name_record(font, 5) or "Unknown"
        designer = name_record(font, 9)
        manufacturer = name_record(font, 8)
        license_text = name_record(font, 13)
        copyright_text = name_record(font, 0)
        weight = 400
        if "OS/2" in font:
            weight = int(font["OS/2"].usWeightClass or 400)
        style = "italic" if "italic" in subfamily.lower() else "normal"
        return {
            "family": family,
            "styleName": subfamily,
            "fullName": full_name,
            "version": version,
            "designer": designer,
            "manufacturer": manufacturer,
            "license": license_text,
            "copyright": copyright_text,
            "weight": weight,
            "style": style,
        }
    finally:
        font.close()


def css_for(font: dict[str, object], prefix: str = "..") -> str:
    family = str(font["family"]).replace("\\", "\\\\").replace('"', '\\"')
    base = f'{prefix}/fonts/{font["group"]}/{font["slug"]}'
    return (
        "@font-face {\n"
        f'  font-family: "{family}";\n'
        "  src:\n"
        f'    url("{base}.woff2") format("woff2"),\n'
        f'    url("{base}.woff") format("woff"),\n'
        f'    url("{base}.ttf") format("truetype");\n'
        f'  font-weight: {font["weight"]};\n'
        f'  font-style: {font["style"]};\n'
        "  font-display: swap;\n"
        "}\n"
    )


def convert(source: Path, target_base: Path) -> None:
    shutil.copy2(source, target_base.with_suffix(".ttf"))
    for flavor in ("woff", "woff2"):
        font = TTFont(source)
        try:
            font.flavor = flavor
            if flavor == "woff2":
                # Some legacy Nastaleeq fonts contain enormous glyph programs;
                # skipping optional glyf/loca transforms avoids pathological
                # conversion times while retaining a standards-valid WOFF2.
                font.flavorData = WOFF2FlavorData(
                    data=font.flavorData, transformedTables=set()
                )
            font.save(target_base.with_suffix(f".{flavor}"))
        finally:
            font.close()


def font_page(font: dict[str, object]) -> str:
    data = json.dumps(font, ensure_ascii=False).replace("</", "<\\/")
    title = html.escape(str(font["name"]))
    creator = html.escape(
        str(font.get("designer") or font.get("manufacturer") or "the original font creator and development team")
    )
    return f"""<!doctype html>
<html lang="ur" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
  <meta name="description" content="Preview and use {title} Urdu font in websites, digital platforms, and software applications.">
  <title>{title} — UrduFonts</title>
  <link rel="stylesheet" href="../styles.css?v=20260720-3">
  <link rel="stylesheet" href="../{font['css']}">
</head>
<body class="font-detail-page">
  <header class="site-header compact">
    <a class="brand" href="../index.html" aria-label="UrduFonts home"><span class="brand-mark">اُ</span><span>UrduFonts</span></a>
    <button class="icon-button" id="theme-toggle" type="button" aria-label="Toggle dark mode">◐</button>
  </header>
  <main class="detail-shell">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../index.html">Library</a><span>←</span><span>{title}</span></nav>
    <section class="detail-hero">
      <div class="eyebrow">URDU FONT SPECIMEN</div>
      <h1>{title}</h1>
      <p class="detail-urdu" style="font-family: {html.escape(json.dumps(str(font['family']), ensure_ascii=False))}">اردو زبان بہت خوبصورت ہے</p>
      <textarea id="detail-preview" class="detail-editor" dir="rtl" aria-label="Editable font preview">بسم اللہ الرحمن الرحیم — یہ عبارت بدل کر فونٹ آزمائیں</textarea>
      <div class="detail-actions">
        <button class="primary-button" data-copy="html">Copy HTML link</button>
        <button class="secondary-button" data-copy="css">Copy CSS</button>
        <a class="secondary-button" href="../{font['download']}" download>Download TTF</a>
        <a class="secondary-button" href="../{font['woff2']}" download>Download WOFF2</a>
      </div>
    </section>
    <section class="detail-grid">
      <article class="info-panel"><h2>Font information</h2><dl>
        <div><dt>Family</dt><dd>{html.escape(str(font['family']))}</dd></div>
        <div><dt>Style</dt><dd>{html.escape(str(font['styleName']))}</dd></div>
        <div><dt>Weight</dt><dd>{font['weight']}</dd></div>
        <div><dt>Version</dt><dd>{html.escape(str(font['version']))}</dd></div>
        <div><dt>File size</dt><dd>{font['sizeLabel']}</dd></div>
      </dl></article>
      <article class="info-panel ltr" dir="ltr"><h2>English specimen</h2><p class="english-specimen" style="font-family: {html.escape(json.dumps(str(font['family']), ensure_ascii=False))}">The quick brown fox jumps over the lazy dog.<br>ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>0123456789</p></article>
    </section>
    <section class="code-panel" dir="ltr"><h2>Website &amp; application setup</h2><p>For a website, CMS, publishing platform, or web app, add this link inside the page <code>&lt;head&gt;</code>:</p><pre><code id="html-code"></code></pre><p>Then apply the font in your CSS. Software that supports custom web fonts can use the downloadable WOFF2, WOFF, or TTF files directly.</p><pre><code id="css-code"></code></pre></section>
    <section class="creator-credit" dir="ltr"><span class="credit-mark">♥</span><div><div class="eyebrow">WITH APPRECIATION</div><h2>Thank you to the people behind this typeface.</h2><p>We gratefully acknowledge <strong>{creator}</strong> for the skill, patience, and cultural care invested in creating and developing <strong>{title}</strong>. Their work helps Urdu remain expressive, beautiful, and accessible in the digital world.</p></div></section>
    <section class="license-note"><strong>Developer &amp; rights disclaimer:</strong> UrduFonts is an independent technical archive and does not claim authorship, ownership, endorsement, or affiliation with this font’s designer, developer, foundry, or rights holder. The font remains the intellectual work of its original creator(s). Embedded names are shown for attribution where available; missing metadata does not diminish anyone’s rights or contribution. Verify the original license before commercial use, modification, or redistribution. Rights holders may open a GitHub issue to request corrected credit or removal.</section>
  </main>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
  <script>window.FONT_DATA = {data};</script>
  <script src="../js/font-page.js?v=20260720-3"></script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", nargs="?", type=Path, help="Directory containing TTF files")
    parser.add_argument(
        "--pages-only",
        action="store_true",
        help="Regenerate preview pages from the existing data/fonts.json",
    )
    args = parser.parse_args()
    if args.pages_only:
        database = ROOT / "data" / "fonts.json"
        if not database.is_file():
            parser.error("data/fonts.json is required for --pages-only")
        fonts = json.loads(database.read_text(encoding="utf-8"))
        preview_dir = ROOT / "preview"
        if preview_dir.exists():
            shutil.rmtree(preview_dir)
        preview_dir.mkdir(parents=True)
        for item in fonts:
            (preview_dir / f"{item['slug']}.html").write_text(
                font_page(item), encoding="utf-8", newline="\n"
            )
        print(f"Regenerated {len(fonts)} preview pages")
        return 0
    if args.source is None:
        parser.error("source is required unless --pages-only is used")
    source_dir = args.source.expanduser().resolve()
    sources = sorted(source_dir.rglob("*.ttf"), key=lambda p: p.name.casefold())
    if not sources:
        parser.error(f"No TTF files found in {source_dir}")

    for folder in (ROOT / "fonts", ROOT / "css", ROOT / "data", ROOT / "preview"):
        if folder.exists():
            shutil.rmtree(folder)
        folder.mkdir(parents=True)
    for group in GROUPS:
        (ROOT / "fonts" / group).mkdir()

    used_slugs: Counter[str] = Counter()
    fonts: list[dict[str, object]] = []
    failures: list[dict[str, str]] = []
    by_group: dict[str, list[dict[str, object]]] = defaultdict(list)

    for index, source in enumerate(sources, 1):
        try:
            meta = metadata(source)
            raw_slug = safe_name(source.stem)
            used_slugs[raw_slug.lower()] += 1
            suffix = used_slugs[raw_slug.lower()]
            slug = raw_slug if suffix == 1 else f"{raw_slug}-{suffix}"
            first = slug[0].upper() if slug else ""
            group = first if first in GROUPS[:-1] else "Other"
            target_base = ROOT / "fonts" / group / slug
            convert(source, target_base)
            size = target_base.with_suffix(".ttf").stat().st_size
            item: dict[str, object] = {
                "id": index,
                "name": str(meta["fullName"]),
                "family": str(meta["family"]),
                "slug": slug,
                "group": group,
                "styleName": str(meta["styleName"]),
                "style": str(meta["style"]),
                "weight": int(meta["weight"]),
                "version": str(meta["version"]),
                "designer": meta["designer"],
                "manufacturer": meta["manufacturer"],
                "license": meta["license"],
                "copyright": meta["copyright"],
                "credit": meta["designer"] or meta["manufacturer"] or "Original font creator(s)",
                "css": f"css/{slug}.css",
                "download": f"fonts/{group}/{slug}.ttf",
                "woff": f"fonts/{group}/{slug}.woff",
                "woff2": f"fonts/{group}/{slug}.woff2",
                "preview": f"preview/{slug}.html",
                "size": size,
                "sizeLabel": f"{size / 1024:.0f} KB" if size < 1024 * 1024 else f"{size / (1024 * 1024):.1f} MB",
            }
            (ROOT / "css" / f"{slug}.css").write_text(css_for(item), encoding="utf-8", newline="\n")
            (ROOT / "preview" / f"{slug}.html").write_text(font_page(item), encoding="utf-8", newline="\n")
            fonts.append(item)
            by_group[group].append(item)
            print(f"[{index}/{len(sources)}] {source.name} -> {slug}")
        except Exception as exc:
            failures.append({"file": str(source), "error": str(exc)})
            print(f"ERROR {source.name}: {exc}", file=sys.stderr)

    all_css = "\n".join(css_for(item) for item in fonts)
    (ROOT / "css" / "all.css").write_text(all_css, encoding="utf-8", newline="\n")
    for group in GROUPS:
        content = "\n".join(css_for(item) for item in by_group[group])
        (ROOT / "css" / f"{group}.css").write_text(content, encoding="utf-8", newline="\n")
    (ROOT / "data" / "fonts.json").write_text(
        json.dumps(fonts, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n"
    )
    report = {"sourceCount": len(sources), "processed": len(fonts), "failed": failures}
    (ROOT / "data" / "build-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8", newline="\n"
    )
    print(json.dumps(report, ensure_ascii=False))
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
