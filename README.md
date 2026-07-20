# UrduFonts

A searchable, GitHub Pages-hosted Urdu font library and lightweight font CDN. The site lets designers, publishers, developers, and application creators preview fonts in the browser, copy ready-to-use snippets, and download web-ready font files without installing them locally.

**Live library:** <https://mianashfaq.github.io/UrduFonts/>

## Library status

- 253 valid Urdu/Arabic TrueType fonts published
- TTF, WOFF, and WOFF2 generated for every published font
- One lightweight CSS file and one preview page per font
- Alphabetical stylesheets plus a complete `all.css`
- 43 source files rejected because their contents are not valid TrueType/OpenType data despite their `.ttf` extension; see [`data/build-report.json`](data/build-report.json)

## Use one font

Open the live library, choose a font, and copy its exact link and family name. A typical setup looks like:

```html
<link rel="stylesheet" href="https://mianashfaq.github.io/UrduFonts/css/jameel-noori-nastaleeq-regular-1.css">
```

```css
.urdu-text {
  font-family: "Jameel Noori Nastaleeq";
}
```

Individual stylesheets load WOFF2 first, with WOFF and TTF fallbacks.

## Load every font

```html
<link rel="stylesheet" href="https://mianashfaq.github.io/UrduFonts/css/all.css">
```

`all.css` is convenient for experimentation but is intentionally large. For production websites and applications, use one-font stylesheets or an alphabetical stylesheet such as `css/J.css`.

## Websites, platforms, and applications

The library works with standard websites, CMS platforms, publishing systems, Blogger and WordPress themes, web applications, hybrid applications, and software that supports custom CSS or web-font files. Use the hosted CSS link for web projects, or download WOFF2, WOFF, or TTF for a platform that requires local application assets.

### Blogger example

1. Open **Theme → Edit HTML** in Blogger.
2. Paste the chosen font's `<link>` immediately before `</head>`.
3. Add the copied `font-family` rule to the relevant selector, for example `.post-body`.
4. Save the theme and refresh the blog.

Every individual preview page contains the exact HTML link and CSS declaration with copy buttons.

## Project structure

```text
fonts/A/ … fonts/Z/     TTF, WOFF, and WOFF2 files grouped by source filename
fonts/Other/            Files whose names do not begin with A–Z
css/all.css             All @font-face declarations
css/A.css … Z.css       Alphabetical subsets
css/<font>.css          One @font-face declaration per font
data/fonts.json         Search and preview database
data/build-report.json  Reproducible conversion report
preview/<font>.html     Individual specimen and setup pages
js/                     Search, lazy-loading, copy, and theme behavior
scripts/                Reproducible library generator
```

## Performance

The homepage never loads the full font collection. It renders cards in small batches and uses `IntersectionObserver` to attach a font stylesheet only when the corresponding card approaches the viewport. Search and alphabet filtering operate against the JSON index without loading font binaries.

## Rebuild the library

Install the Python dependencies, then point the generator at a directory containing `.ttf` files:

```bash
python -m pip install -r requirements.txt
python scripts/build_library.py "/path/to/Urdu Fonts"
```

The build report records every accepted and rejected source file.

## License notes

### With appreciation

Our sincere thanks to every designer, calligrapher, typographer, engineer, foundry, and contributor whose patience and artistry made these fonts possible. Their work preserves the character of Urdu, expands its digital future, and gives writers, publishers, and developers a richer voice. Every individual font page displays embedded designer or manufacturer attribution when the source font provides it, together with a general acknowledgement when it does not.

### Font developer and rights disclaimer

This repository is an independent technical archive, not a blanket license grant. UrduFonts does not claim authorship, ownership, endorsement, sponsorship, or affiliation with any font’s designer, developer, foundry, publisher, or rights holder. Every font remains the intellectual work and property of its original creator(s) and rights holder(s).

Font files retain their original embedded copyright and license metadata where available. A missing, incomplete, or inaccurate metadata record does not diminish the creator’s contribution or legal rights. Review the original license before commercial use, modification, embedding, or redistribution. Microsoft and Adobe font names, where present in the source collection, are trademarks of their respective owners. Rights holders and creators may open a GitHub issue to request corrected attribution or removal.
