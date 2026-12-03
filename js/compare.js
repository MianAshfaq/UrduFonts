(() => {
  const defaults = ["jameel-noori-nastaleeq-regular-1", "fajer-noori-nastalique-regular-1", "naskh-unicode-regular-1"];
  const samples = {
    paragraph: "اردو زبان بہت خوبصورت ہے۔ لفظوں کی اپنی ایک دنیا ہوتی ہے۔",
    poetry: "دل ہی تو ہے نہ سنگ و خشت، درد سے بھر نہ آئے کیوں\n> روئیں گے ہم ہزار بار، کوئی ہمیں ستائے کیوں",
    letters: "ب پ ت ٹ ث ج چ ح خ د ڈ ذ ر ڑ ز ژ س ش ص ض ط ظ ع غ ف ق ک گ ل م ن ں و ہ ھ ء ی ے",
    mixed: "اردو Typography — نستعلیق اور Naskh\n> Design with Urdu · ۱۲۳۴۵۶۷۸۹۰"
  };
  const $ = (selector) => document.querySelector(selector);
  const grid = $("#lab-grid");
  const search = $("#lab-search");
  const suggestions = $("#lab-suggestions");
  const selected = [];
  const loaded = new Set();
  let fonts = [];
  let toastTimer;
  let sampleMode = "paragraph";
  let viewMode = "stacked";
  let headingFont = null;
  let bodyFont = null;

  function toast(message) {
    const node = $("#toast"); node.textContent = message; node.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove("show"), 2000);
  }
  async function copyText(text, label) {
    try { await navigator.clipboard.writeText(text); toast(`${label} copied`); }
    catch {
      const field = document.createElement("textarea"); field.value = text; field.style.position = "fixed"; field.style.opacity = "0"; document.body.append(field); field.select();
      const copied = document.execCommand("copy"); field.remove(); toast(copied ? `${label} copied` : "Copy was unavailable in this browser");
    }
  }
  function loadCss(font) {
    if (loaded.has(font.css)) return;
    loaded.add(font.css);
    const link = document.createElement("link"); link.rel = "stylesheet"; link.href = new URL(font.css, location.href).href; document.head.append(link);
  }
  function updateUrl() {
    const url = new URL(location.href);
    url.searchParams.set("fonts", [...new Set(selected.map((font) => font.slug))].join(","));
    url.searchParams.set("text", $("#lab-text").value);
    url.searchParams.set("size", $("#size-control").value);
    url.searchParams.set("leading", $("#spacing-control").value);
    url.searchParams.set("paper", $("#paper-control").value);
    url.searchParams.set("view", viewMode);
    url.searchParams.set("heading", headingFont?.slug || "");
    url.searchParams.set("body", bodyFont?.slug || "");
    url.searchParams.set("scene", $("#scene-choice").value);
    history.replaceState(null, "", url);
    sessionStorage.setItem("urdufonts-lab", JSON.stringify({ fonts: selected.map((font) => font.slug), text: $("#lab-text").value, size: $("#size-control").value, leading: $("#spacing-control").value, paper: $("#paper-control").value, view: viewMode, heading: headingFont?.slug || "", body: bodyFont?.slug || "", scene: $("#scene-choice").value }));
  }
  function renderPairing() {
    if (!headingFont || !bodyFont) return;
    loadCss(headingFont); loadCss(bodyFont);
    const raw = $("#lab-text").value.trim() || "اردو زبان بہت خوبصورت ہے۔";
    const lines = raw.split(/\r?\n/).map((line) => line.replace(/^>\s*/, "").trim()).filter(Boolean);
    const title = lines[0] || "اردو زبان بہت خوبصورت ہے۔";
    $("#publication-title").textContent = title.length > 100 ? `${title.slice(0, 100)}…` : title;
    $("#publication-deck").textContent = lines[1] || "لفظوں کی اپنی ایک دنیا ہوتی ہے۔";
    $("#publication-body").textContent = lines.join("\n\n");
    $("#publication-title").style.fontFamily = JSON.stringify(headingFont.family);
    $("#publication-kicker").style.fontFamily = JSON.stringify(headingFont.family);
    ["#publication-deck", "#publication-body", "#publication-byline"].forEach((selector) => { $(selector).style.fontFamily = JSON.stringify(bodyFont.family); });
    const layout = $("#scene-choice").value;
    $("#publication-preview").dataset.layout = layout;
    $("#publication-preview").dataset.paper = $("#paper-control").value;
    const labels = { article: "NEWS ARTICLE", poetry: "POETRY PAGE", book: "BOOK SPREAD", mobile: "PHONE FEED" };
    $("#publication-context").textContent = labels[layout];
    $("#publication-font-label").textContent = `${headingFont.name} / ${bodyFont.name}`;
    updateUrl();
  }
  function populatePairSelectors(params, saved) {
    const headingSelect = $("#heading-font"), bodySelect = $("#body-font");
    const options = document.createDocumentFragment();
    fonts.forEach((font) => {
      const option = document.createElement("option"); option.value = font.slug; option.textContent = font.name; options.append(option);
    });
    headingSelect.replaceChildren(options.cloneNode(true)); bodySelect.replaceChildren(options.cloneNode(true));
    const resolve = (requested, fallback) => fonts.find((font) => font.slug === requested) || fonts.find((font) => font.slug === fallback) || fonts[0];
    headingFont = resolve(params.get("heading") || saved.heading, "jameel-noori-kasheeda-regular-1");
    bodyFont = resolve(params.get("body") || saved.body, "naskh-unicode-regular-1");
    headingSelect.value = headingFont.slug; bodySelect.value = bodyFont.slug;
    const scene = params.get("scene") || saved.scene;
    if (["article", "poetry", "book", "mobile"].includes(scene)) $("#scene-choice").value = scene;
  }
  function render() {
    grid.replaceChildren(); grid.dataset.paper = $("#paper-control").value; grid.dataset.view = viewMode;
    const size = `${$("#size-control").value}px`;
    const leading = Number($("#spacing-control").value) / 10;
    const content = $("#lab-text").value || "اردو زبان بہت خوبصورت ہے۔";
    if (viewMode === "overlay" && selected.length) {
      selected.forEach(loadCss);
      const card = document.createElement("article"); card.className = "lab-overlay-card";
      const head = document.createElement("div"); head.className = "lab-overlay-head";
      const heading = document.createElement("h2"); heading.textContent = "Texture comparison"; head.append(heading);
      const legend = document.createElement("div"); legend.className = "lab-overlay-legend";
      selected.forEach((font, index) => {
        const item = document.createElement("span"); item.className = `overlay-label overlay-label-${index + 1}`;
        item.textContent = `${index + 1}. ${font.name}`; legend.append(item);
      });
      head.append(legend);
      const stage = document.createElement("div"); stage.className = "lab-overlay-stage";
      selected.forEach((font, index) => {
        const sample = document.createElement("div"); sample.className = `lab-overlay-text overlay-text-${index + 1}`;
        sample.lang = "ur"; sample.dir = "rtl"; sample.textContent = content;
        sample.style.fontFamily = JSON.stringify(font.family); sample.style.fontSize = size; sample.style.lineHeight = String(leading);
        stage.append(sample);
      });
      const foot = document.createElement("p"); foot.className = "lab-overlay-note";
      foot.textContent = "Each color shows the same text set in a different font. Overlay is for comparing overall shape and texture.";
      card.append(head, stage, foot); grid.append(card);
      const add = $("#add-font"); add.disabled = selected.length >= 4; add.textContent = selected.length >= 4 ? "4 fonts selected" : "＋ Add a font";
      $("#lab-count").textContent = `${selected.length} of 4 fonts selected · ${fonts.length.toLocaleString()} in the library`;
      updateUrl(); renderPairing(); return;
    }
    selected.forEach((font, index) => {
      loadCss(font);
      const card = document.createElement("article"); card.className = "lab-card";
      const head = document.createElement("div"); head.className = "lab-card-head";
      const number = document.createElement("span"); number.textContent = `SPECIMEN ${String(index + 1).padStart(2, "0")}`;
      const name = document.createElement("h2"); name.textContent = font.name;
      const remove = document.createElement("button"); remove.className = "lab-remove"; remove.type = "button"; remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${font.name}`);
      remove.addEventListener("click", () => { selected.splice(index, 1); render(); });
      head.append(number, name, remove);
      const sample = document.createElement("div"); sample.className = "lab-specimen"; sample.lang = "ur"; sample.dir = "rtl"; sample.textContent = content;
      sample.style.fontFamily = JSON.stringify(font.family); sample.style.fontSize = size; sample.style.lineHeight = String(leading);
      sample.dataset.overlayOrder = String(index);
      const foot = document.createElement("div"); foot.className = "lab-card-foot"; foot.textContent = `${font.styleName} · ${font.sizeLabel} · ${font.credit}`;
      card.append(head, sample, foot); grid.append(card);
    });
    const add = $("#add-font"); add.disabled = selected.length >= 4; add.textContent = selected.length >= 4 ? "4 fonts selected" : "＋ Add a font";
    $("#lab-count").textContent = `${selected.length} of 4 fonts selected · ${fonts.length.toLocaleString()} in the library`;
    updateUrl(); renderPairing();
  }
  function addFont(font) {
    if (!font || selected.some((item) => item.slug === font.slug)) return;
    if (selected.length >= 4) { toast("Remove a font to add another"); return; }
    selected.push(font); search.value = ""; suggestions.hidden = true; render();
  }
  function showSuggestions() {
    const query = search.value.trim().toLocaleLowerCase(); suggestions.replaceChildren();
    if (!query) { suggestions.hidden = true; return; }
    const results = fonts.filter((font) => !selected.some((item) => item.slug === font.slug) && `${font.name} ${font.family} ${font.slug}`.toLocaleLowerCase().includes(query)).slice(0, 8);
    results.forEach((font) => {
      const button = document.createElement("button"); button.type = "button"; button.role = "option"; button.textContent = font.name;
      button.addEventListener("click", () => addFont(font)); suggestions.append(button);
    });
    if (!results.length) { const empty = document.createElement("span"); empty.className = "lab-no-results"; empty.textContent = "No fonts found"; suggestions.append(empty); }
    suggestions.hidden = false;
  }
  function setupTheme() {
    const stored = localStorage.getItem("urdufonts-theme");
    const preferred = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = stored || preferred;
    $("#theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next; localStorage.setItem("urdufonts-theme", next);
    });
  }

  async function exportPng() {
    if (!selected.length) { toast("Add a font before saving a specimen"); return; }
    const button = $("#export-button"); button.disabled = true; button.textContent = "Preparing…";
    try {
      selected.forEach(loadCss);
      await document.fonts.ready;
      const width = 1600, padding = 80, headerHeight = 190, panelHeight = 300, panelGap = 24;
      const canvas = document.createElement("canvas");
      canvas.width = width * 2; canvas.height = (headerHeight + selected.length * (panelHeight + panelGap) + padding) * 2;
      const ctx = canvas.getContext("2d"); ctx.scale(2, 2);
      ctx.fillStyle = "#f4f0e7"; ctx.fillRect(0, 0, width, canvas.height / 2);
      ctx.fillStyle = "#173f35"; ctx.font = "700 20px sans-serif"; ctx.direction = "ltr"; ctx.textAlign = "left";
      ctx.fillText("URDUFONTS · TYPE SPECIMEN", padding, 66);
      ctx.fillStyle = "#152823"; ctx.font = "40px Georgia, serif"; ctx.fillText("A closer look at Urdu type", padding, 120);
      const paper = $("#paper-control").value;
      const backgrounds = { cream: "#f4f0e7", white: "#ffffff", ink: "#18231f" };
      const foreground = paper === "ink" ? "#f4f0e7" : "#152823";
      const text = $("#lab-text").value || "اردو زبان بہت خوبصورت ہے۔";
      const fontSize = Number($("#size-control").value), lineHeight = Number($("#spacing-control").value) / 10;
      selected.forEach((font, index) => {
        const top = headerHeight + index * (panelHeight + panelGap);
        ctx.fillStyle = backgrounds[paper]; ctx.fillRect(padding, top, width - padding * 2, panelHeight);
        ctx.strokeStyle = "#cfc8bb"; ctx.lineWidth = 1; ctx.strokeRect(padding, top, width - padding * 2, panelHeight);
        ctx.direction = "ltr"; ctx.textAlign = "left"; ctx.fillStyle = paper === "ink" ? "#d6ae53" : "#62716c";
        ctx.font = "700 16px sans-serif"; ctx.fillText(`SPECIMEN ${String(index + 1).padStart(2, "0")}`, padding + 28, top + 37);
        ctx.fillStyle = foreground; ctx.font = "24px Georgia, serif"; ctx.fillText(font.name, padding + 28, top + 76);
        ctx.direction = "rtl"; ctx.textAlign = "right"; ctx.fillStyle = foreground;
        ctx.font = `${fontSize}px ${JSON.stringify(font.family)}, sans-serif`;
        const maxWidth = width - padding * 2 - 56, lines = [];
        text.split(/\r?\n/).forEach((paragraph) => {
          let line = "";
          paragraph.trim().split(/\s+/).filter(Boolean).forEach((word) => {
            if (word === ">") { if (line) lines.push(line); line = ""; return; }
            const next = line ? `${line} ${word}` : word;
            if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
          });
          if (line) lines.push(line);
        });
        const visible = lines.slice(0, Math.max(1, Math.floor((panelHeight - 100) / (fontSize * lineHeight))));
        visible.forEach((line, row) => ctx.fillText(line, width - padding - 28, top + 145 + row * fontSize * lineHeight, maxWidth));
      });
      const link = document.createElement("a"); link.download = "urdufonts-specimen.png"; link.href = canvas.toDataURL("image/png"); link.click();
      toast("Specimen PNG saved");
    } catch { toast("Could not export. Try a smaller text sample."); }
    finally { button.disabled = false; button.textContent = "Save PNG"; }
  }

  $("#lab-text").addEventListener("input", render);
  $("#size-control").addEventListener("input", (event) => { $("#size-output").value = `${event.target.value}px`; render(); });
  $("#spacing-control").addEventListener("input", (event) => { $("#spacing-output").value = `${(Number(event.target.value) / 10).toFixed(1)}×`; render(); });
  $("#paper-control").addEventListener("change", render);
  $("#heading-font").addEventListener("change", () => { headingFont = fonts.find((font) => font.slug === $("#heading-font").value); renderPairing(); });
  $("#body-font").addEventListener("change", () => { bodyFont = fonts.find((font) => font.slug === $("#body-font").value); renderPairing(); });
  $("#scene-choice").addEventListener("change", renderPairing);
  $("#copy-pair-css").addEventListener("click", () => {
    if (!headingFont || !bodyFont) return;
    const base = new URL("./", location.href);
    const snippet = `<link rel="stylesheet" href="${new URL(headingFont.css, base).href}">\n<link rel="stylesheet" href="${new URL(bodyFont.css, base).href}">\n\nh1, .urdu-heading { font-family: ${JSON.stringify(headingFont.family)}, sans-serif; }\nbody, .urdu-body { font-family: ${JSON.stringify(bodyFont.family)}, sans-serif; }`;
    copyText(snippet, "Font setup");
  });
  document.querySelectorAll("[data-sample]").forEach((button) => button.addEventListener("click", () => {
    sampleMode = button.dataset.sample;
    document.querySelectorAll("[data-sample]").forEach((item) => item.classList.toggle("active", item === button));
    $("#lab-text").value = samples[sampleMode]; render();
  }));
  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => {
    viewMode = button.dataset.view;
    document.querySelectorAll("[data-view]").forEach((item) => { const active = item === button; item.classList.toggle("active", active); item.setAttribute("aria-pressed", String(active)); });
    $("#view-help").textContent = viewMode === "overlay" ? "The same text is layered by font to compare overall texture." : "Read each font in its own specimen card.";
    render();
  }));
  search.addEventListener("input", showSuggestions);
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); const first = suggestions.querySelector("button"); if (first) first.click(); }
    if (event.key === "Escape") suggestions.hidden = true;
  });
  document.addEventListener("click", (event) => { if (!event.target.closest(".lab-search") && !event.target.closest(".lab-suggestions")) suggestions.hidden = true; });
  $("#add-font").addEventListener("click", () => { search.focus(); showSuggestions(); });
  $("#share-button").addEventListener("click", async () => {
    updateUrl();
    try {
      if (navigator.share) await navigator.share({ title: "Urdu type specimen", text: "Compare this Urdu font specimen", url: location.href });
      else { await navigator.clipboard.writeText(location.href); toast("Share link copied"); }
    } catch (error) { if (error.name !== "AbortError") toast("Copy the link from your browser address bar"); }
  });
  $("#export-button").addEventListener("click", exportPng);

  setupTheme();
  fetch("data/fonts.json").then((response) => { if (!response.ok) throw new Error("Font data unavailable"); return response.json(); }).then((data) => {
    fonts = data;
    const params = new URLSearchParams(location.search);
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem("urdufonts-lab") || "{}"); } catch { saved = {}; }
    populatePairSelectors(params, saved);
    const fromUrl = (params.get("fonts") || "").split(",").filter(Boolean).map((slug) => fonts.find((font) => font.slug === slug)).filter(Boolean);
    const fromSession = Array.isArray(saved.fonts) ? saved.fonts.map((slug) => fonts.find((font) => font.slug === slug)).filter(Boolean) : [];
    const initialFonts = fromUrl.length ? fromUrl : fromSession.length ? fromSession : defaults.map((slug) => fonts.find((font) => font.slug === slug)).filter(Boolean);
    selected.push(...initialFonts.filter((font, index) => initialFonts.findIndex((item) => item.slug === font.slug) === index).slice(0, 4));
    if (params.has("text")) $("#lab-text").value = params.get("text").slice(0, 500);
    else if (typeof saved.text === "string") $("#lab-text").value = saved.text.slice(0, 500);
    const size = Number(params.get("size") || saved.size); if (size >= 20 && size <= 76) $("#size-control").value = String(size);
    const leading = Number(params.get("leading") || saved.leading); if (leading >= 12 && leading <= 30) $("#spacing-control").value = String(leading);
    const paper = params.get("paper") || saved.paper; if (["cream", "white", "ink"].includes(paper)) $("#paper-control").value = paper;
    const view = params.get("view") || saved.view;
    if (["stacked", "overlay"].includes(view)) {
      viewMode = view;
      document.querySelectorAll("[data-view]").forEach((button) => { const active = button.dataset.view === view; button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active)); });
      $("#view-help").textContent = view === "overlay" ? "The same text is layered by font to compare overall texture." : "Read each font in its own specimen card.";
    }
    $("#size-output").value = `${$("#size-control").value}px`;
    $("#spacing-output").value = `${(Number($("#spacing-control").value) / 10).toFixed(1)}×`;
    grid.setAttribute("aria-busy", "false"); render(); renderPairing();
  }).catch(() => { $("#lab-count").textContent = "The font database could not be loaded."; grid.setAttribute("aria-busy", "false"); });
})();
