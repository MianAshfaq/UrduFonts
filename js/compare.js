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
  let artAnimationTimer = 0;
  let artFrame = 0;
  const artCanvas = $("#art-canvas");
  const artContext = artCanvas.getContext("2d");
  const artState = { image: null, objectUrl: "", x: 0.5, y: 0.55, alignment: "right", dragging: false };
  const artRatios = { portrait: [1200, 1500], square: [1200, 1200], landscape: [1600, 900] };
  const artMotionFamilies = [
    { id: "rise", name: "Rise into view" }, { id: "drop", name: "Drop into place" },
    { id: "slide-left", name: "Slide from the left" }, { id: "slide-right", name: "Slide from the right" },
    { id: "zoom-in", name: "Zoom forward" }, { id: "zoom-out", name: "Zoom back" },
    { id: "bounce", name: "Soft bounce" }, { id: "swing", name: "Calligraphy swing" },
    { id: "wave", name: "Wave the lines" }, { id: "pulse", name: "Glow pulse" }
  ];
  const artMotionFavoritesKey = "urdufonts-motion-favorites";
  let artMotionFavorites = new Set();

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
    const artSelect = $("#art-font"), artOptions = document.createDocumentFragment();
    fonts.forEach((font) => { const option = document.createElement("option"); option.value = font.slug; option.textContent = font.name; artOptions.append(option); });
    artSelect.replaceChildren(artOptions);
    artSelect.value = fonts.find((font) => font.slug === "fajer-noori-nastalique-regular-1")?.slug || headingFont.slug;
    const motionSelect = $("#art-motion");
    const gallery = $("#art-motion-gallery");
    try {
      const storedFavorites = JSON.parse(localStorage.getItem(artMotionFavoritesKey) || "[]");
      if (Array.isArray(storedFavorites)) artMotionFavorites = new Set(storedFavorites.filter((value) => typeof value === "string"));
    } catch { artMotionFavorites = new Set(); }
    artMotionFamilies.forEach((family) => {
      const group = document.createElement("optgroup"); group.label = family.name;
      for (let variant = 1; variant <= 10; variant += 1) {
        const option = document.createElement("option"); option.value = `${family.id}-${variant}`;
        option.textContent = `${family.name} · ${String(variant).padStart(2, "0")}`; group.append(option);
        const card = document.createElement("div"); card.className = "art-motion-card"; card.dataset.motion = option.value; card.setAttribute("role", "option"); card.setAttribute("aria-selected", "false");
        const preview = document.createElement("button"); preview.className = "art-motion-preview"; preview.type = "button"; preview.setAttribute("aria-label", `Preview ${option.textContent}`);
        const tile = document.createElement("canvas"); tile.className = "art-motion-tile"; tile.width = 240; tile.height = 104; tile.setAttribute("aria-hidden", "true"); preview.append(tile);
        const name = document.createElement("span"); name.className = "art-motion-name"; name.textContent = option.textContent; preview.append(name);
        const favorite = document.createElement("button"); favorite.className = "art-motion-favorite"; favorite.type = "button"; favorite.dataset.favorite = option.value; favorite.textContent = artMotionFavorites.has(option.value) ? "★" : "☆"; favorite.setAttribute("aria-label", `${artMotionFavorites.has(option.value) ? "Remove from" : "Add to"} favorites: ${option.textContent}`); favorite.setAttribute("aria-pressed", String(artMotionFavorites.has(option.value)));
        card.append(preview, favorite); gallery.append(card);
      }
      motionSelect.append(group);
    });
    $("#art-motion-count").textContent = `${artMotionFamilies.length * 10} animation designs`;
    renderArtMotionGallery();
    drawArtMotionTiles();
    $("#art-size-output").value = `${$("#art-size").value}px`;
    $("#art-spacing-output").value = `${(Number($("#art-spacing").value) / 10).toFixed(1)}×`;
    const scene = params.get("scene") || saved.scene;
    if (["article", "poetry", "book", "mobile"].includes(scene)) $("#scene-choice").value = scene;
  }

  function artLines(ctx, text, maxWidth) {
    const lines = [];
    text.split(/\r?\n/).forEach((paragraph) => {
      let line = "";
      paragraph.trim().split(/\s+/).filter(Boolean).forEach((word) => {
        const candidate = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(candidate).width > maxWidth) { lines.push(line); line = word; } else line = candidate;
      });
      if (line) lines.push(line);
    });
    return lines;
  }
  function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r); ctx.arcTo(x, y + height, x, y, r); ctx.arcTo(x, y, x + width, y, r); ctx.closePath();
  }
  function drawArt(target = artCanvas, frame = 0) {
    if (!target) return;
    const ctx = target.getContext("2d"), width = target.width, height = target.height;
    const effect = $("#art-effect").value, text = $("#art-text").value.trim();
    ctx.clearRect(0, 0, width, height);
    if (artState.image) {
      const scale = Math.max(width / artState.image.naturalWidth, height / artState.image.naturalHeight);
      const drawWidth = artState.image.naturalWidth * scale, drawHeight = artState.image.naturalHeight * scale;
      ctx.drawImage(artState.image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
    } else {
      const backdrop = ctx.createLinearGradient(0, 0, width, height); backdrop.addColorStop(0, "#314f46"); backdrop.addColorStop(1, "#162c25");
      ctx.fillStyle = backdrop; ctx.fillRect(0, 0, width, height);
    }
    if (!text) return;
    const font = fonts.find((item) => item.slug === $("#art-font").value);
    if (font) { loadCss(font); ctx.font = `${Number($("#art-size").value) * width / 1200}px ${JSON.stringify(font.family)}, sans-serif`; }
    else ctx.font = `${Number($("#art-size").value) * width / 1200}px sans-serif`;
    ctx.direction = "rtl";
    ctx.textAlign = artState.alignment;
    ctx.textBaseline = "middle";
    const size = Number($("#art-size").value) * width / 1200;
    const lineHeight = size * Number($("#art-spacing").value) / 10;
    const maxWidth = width * 0.82;
    const lines = artLines(ctx, text, maxWidth).slice(0, 8);
    const widths = lines.map((line) => Math.min(ctx.measureText(line).width, maxWidth));
    const blockWidth = Math.min(maxWidth, Math.max(...widths, size) + width * 0.07);
    const blockHeight = Math.max(size, lines.length * lineHeight) + width * 0.05;
    const anchorX = artState.x * width;
    const motionValue = $("#art-motion").value;
    const motionFamily = artMotionFamilies.find((family) => motionValue.startsWith(`${family.id}-`));
    const variant = motionFamily ? Math.max(0, Number(motionValue.slice(motionFamily.id.length + 1)) - 1) : 0;
    const phase = (frame % 12) / 12;
    const eased = 1 - Math.pow(1 - Math.min(1, phase * (1.18 + variant * .035)), 3);
    const amount = .16 + variant * .035;
    let offsetX = 0, offsetY = 0, scale = 1, rotation = 0, opacity = 1;
    if (motionFamily?.id === "rise") offsetY = height * amount * (1 - eased);
    if (motionFamily?.id === "drop") offsetY = -height * amount * (1 - eased);
    if (motionFamily?.id === "slide-left") offsetX = -width * amount * (1 - eased);
    if (motionFamily?.id === "slide-right") offsetX = width * amount * (1 - eased);
    if (motionFamily?.id === "zoom-in") scale = .28 + .72 * eased;
    if (motionFamily?.id === "zoom-out") scale = 1 + amount * 1.7 * (1 - eased);
    if (motionFamily?.id === "bounce") offsetY = height * amount * (1 - eased) + Math.sin(eased * Math.PI * (2 + variant * .16)) * height * amount * .16 * (1 - eased);
    if (motionFamily?.id === "swing") rotation = Math.sin(eased * Math.PI * 2.5) * amount * .9 * (1 - eased);
    if (motionFamily?.id === "wave") offsetY = Math.sin(phase * Math.PI * 2 + variant * .4) * height * amount * .09;
    if (motionFamily?.id === "pulse") scale = 1 + Math.sin(phase * Math.PI * 2 + variant * .18) * amount * .17;
    if (effect === "fire" || effect === "bleed") offsetY += Math.sin(frame * Math.PI / 6) * width * .006;
    if (effect === "fire") opacity = .82 + .18 * (Math.sin(frame * Math.PI / 3 + variant) * .5 + .5);
    const anchorY = artState.y * height + offsetY;
    const top = anchorY - blockHeight / 2;
    ctx.save(); ctx.globalAlpha *= opacity;
    ctx.translate(anchorX + offsetX, anchorY); ctx.rotate(rotation); ctx.scale(scale, scale); ctx.translate(-anchorX, -anchorY);
    if (effect === "glass") {
      const left = artState.alignment === "right" ? anchorX - blockWidth : artState.alignment === "left" ? anchorX : anchorX - blockWidth / 2;
      roundedRect(ctx, left, top, blockWidth, blockHeight, width * 0.025);
      ctx.fillStyle = "rgba(246, 248, 242, .24)"; ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, .48)"; ctx.lineWidth = Math.max(1, width / 700); ctx.stroke();
    }
    if (effect === "fire") {
      ctx.shadowColor = "rgba(255, 83, 12, .95)"; ctx.shadowBlur = width * (0.055 + (frame % 3) * 0.012);
    } else if (effect === "calligraphy") {
      ctx.shadowColor = "rgba(39, 23, 8, .68)"; ctx.shadowBlur = width * 0.014; ctx.shadowOffsetY = width * 0.004;
    } else if (effect === "bleed") {
      ctx.shadowColor = "rgba(90, 0, 17, .9)"; ctx.shadowBlur = width * 0.025; ctx.shadowOffsetY = width * 0.008;
    } else {
      ctx.shadowColor = "rgba(0, 0, 0, .65)"; ctx.shadowBlur = width * 0.018; ctx.shadowOffsetY = width * 0.006;
    }
    lines.forEach((line, index) => {
      const y = anchorY + (index - (lines.length - 1) / 2) * lineHeight;
      if (effect === "fire") {
        const flame = ctx.createLinearGradient(0, y - size * 0.65, 0, y + size * 0.6);
        flame.addColorStop(0, "#fff8a5"); flame.addColorStop(.28, "#ffc72f"); flame.addColorStop(.62, "#ff6a16"); flame.addColorStop(1, "#b90e08"); ctx.fillStyle = flame;
      } else if (effect === "gold") {
        const gold = ctx.createLinearGradient(0, y - size * 0.6, 0, y + size * 0.6);
        gold.addColorStop(0, "#fff6c5"); gold.addColorStop(.24, "#e8c76a"); gold.addColorStop(.5, "#fff0a0"); gold.addColorStop(.72, "#b88a2d"); gold.addColorStop(1, "#f6dd8b"); ctx.fillStyle = gold;
      } else if (effect === "bleed") {
        const ink = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
        ink.addColorStop(0, $("#art-color").value); ink.addColorStop(.65, "#8d1020"); ink.addColorStop(1, "#4d0714"); ctx.fillStyle = ink;
      } else ctx.fillStyle = $("#art-color").value;
      if (effect === "calligraphy") { ctx.lineJoin = "round"; ctx.lineWidth = Math.max(1.5, size * .025); ctx.strokeStyle = "rgba(27, 21, 13, .8)"; ctx.strokeText(line, anchorX, y, maxWidth); }
      ctx.fillText(line, anchorX, y, maxWidth);
      if (effect === "bleed") {
        const widthForLine = widths[index];
        for (let drop = 0; drop < 3; drop += 1) {
          const posX = anchorX + (artState.alignment === "center" ? (drop - 1) * widthForLine * .27 : artState.alignment === "right" ? -widthForLine * (.2 + drop * .27) : widthForLine * (.2 + drop * .27));
          const drip = width * (.018 + ((drop + frame) % 4) * .008);
          ctx.fillStyle = "rgba(112, 5, 24, .88)"; ctx.beginPath(); ctx.ellipse(posX, y + size * .32 + Math.sin(frame + drop) * width * .004, drip * .32, drip, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
    ctx.restore();
  }
  function setArtRatio(value) {
    const [width, height] = artRatios[value] || artRatios.portrait;
    artCanvas.width = width; artCanvas.height = height;
    artCanvas.style.aspectRatio = `${width} / ${height}`;
    drawArt();
  }
  function renderArtMotionGallery() {
    const query = $("#art-motion-search").value.trim().toLocaleLowerCase();
    const favoritesOnly = $("#art-motion-favorites-only").checked;
    document.querySelectorAll(".art-motion-card").forEach((card) => {
      const value = card.dataset.motion;
      const family = artMotionFamilies.find((item) => value.startsWith(`${item.id}-`));
      const variant = value.slice(family.id.length + 1);
      const matches = `${family.name} ${variant} ${value}`.toLocaleLowerCase().includes(query);
      card.hidden = !matches || (favoritesOnly && !artMotionFavorites.has(value));
      card.setAttribute("aria-selected", String(value === $("#art-motion").value));
    });
    const visible = [...document.querySelectorAll(".art-motion-card")].filter((card) => !card.hidden).length;
    $("#art-motion-help").textContent = favoritesOnly && !visible ? "No favorites yet. Tap a star on any design to save it here." : !visible ? "No animations match that search." : `${visible} of 100 designs shown · choose a preview to animate your poster.`;
  }
  function drawArtMotionTiles() {
    document.querySelectorAll(".art-motion-card").forEach((card) => {
      const tile = card.querySelector("canvas"); const ctx = tile.getContext("2d");
      const value = card.dataset.motion; const family = artMotionFamilies.find((item) => value.startsWith(`${item.id}-`));
      const variant = Math.max(0, Number(value.slice(family.id.length + 1)) - 1); const phase = (artFrame % 12) / 12;
      const eased = 1 - Math.pow(1 - Math.min(1, phase * (1.18 + variant * .035)), 3); const amount = .16 + variant * .035;
      let x = 0, y = 0, scale = 1, rotation = 0, alpha = 1;
      if (family.id === "rise") y = 32 * amount * (1 - eased);
      if (family.id === "drop") y = -32 * amount * (1 - eased);
      if (family.id === "slide-left") x = -45 * amount * (1 - eased);
      if (family.id === "slide-right") x = 45 * amount * (1 - eased);
      if (family.id === "zoom-in") scale = .28 + .72 * eased;
      if (family.id === "zoom-out") scale = 1 + amount * 1.7 * (1 - eased);
      if (family.id === "bounce") y = 30 * amount * (1 - eased) + Math.sin(eased * Math.PI * (2 + variant * .16)) * 5 * (1 - eased);
      if (family.id === "swing") rotation = Math.sin(eased * Math.PI * 2.5) * amount * .9 * (1 - eased);
      if (family.id === "wave") y = Math.sin(phase * Math.PI * 2 + variant * .4) * amount * 3;
      if (family.id === "pulse") scale = 1 + Math.sin(phase * Math.PI * 2 + variant * .18) * amount * .17;
      ctx.clearRect(0, 0, tile.width, tile.height); ctx.fillStyle = "#eff3ec"; ctx.fillRect(0, 0, tile.width, tile.height);
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(120 + x, 50 + y); ctx.rotate(rotation); ctx.scale(scale, scale); ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "bold 27px serif"; ctx.shadowColor = "rgba(20, 60, 48, .24)"; ctx.shadowBlur = 4; ctx.fillStyle = "#174b3c"; ctx.fillText("اردو شاعری", 0, 0); ctx.restore();
    });
  }
  function refreshArtAnimation() {
    clearInterval(artAnimationTimer); artAnimationTimer = 0;
    drawArt(artCanvas, artFrame);
    if (!document.hidden) {
      artAnimationTimer = setInterval(() => {
        artFrame = (artFrame + 1) % 12;
        if ($("#art-motion").value !== "none" || ["fire", "bleed"].includes($("#art-effect").value)) drawArt(artCanvas, artFrame);
        drawArtMotionTiles();
      }, 100);
    } else drawArtMotionTiles();
    renderArtMotionGallery();
  }
  function chooseArtScript(value) {
    const patterns = { nastaleeq: /nastaleeq|nastalique/i, diwani: /diwani/i, thuluth: /thuluth/i, kufi: /kufi/i, naskh: /naskh/i };
    const font = fonts.find((item) => patterns[value]?.test(item.name));
    if (!font) { toast("No matching font found in the library"); return; }
    $("#art-font").value = font.slug; redrawArtAfterFontLoad();
  }
  async function loadArtImage(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 20 * 1024 * 1024) { toast("Choose a JPG, PNG or WebP image under 20 MB"); return; }
    if (artState.objectUrl) URL.revokeObjectURL(artState.objectUrl);
    artState.objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { artState.image = image; artState.x = .5; artState.y = .55; $("#art-hint").textContent = "Drag on the picture to place the text. Arrow keys make small adjustments."; $("#art-save-png").disabled = false; $("#art-save-gif").disabled = false; drawArt(); };
    image.onerror = () => toast("This image could not be opened. Try a JPG, PNG or WebP file.");
    image.src = artState.objectUrl;
  }
  function artDownload(blob, filename) {
    const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  async function saveArtGif() {
    if (!artState.image) return;
    const button = $("#art-save-gif"); button.disabled = true;
    try {
      button.textContent = "Making GIF…";
      const gif = await import(new URL("js/vendor/gifenc.esm.js", location.href).href);
      const [outputWidth, outputHeight] = artRatios[$("#art-ratio").value] || artRatios.portrait;
      const width = 640, height = Math.round(width * outputHeight / outputWidth);
      const frameCanvas = document.createElement("canvas"); frameCanvas.width = width; frameCanvas.height = height;
      const encoder = gif.GIFEncoder();
      await document.fonts.ready;
      for (let frame = 0; frame < 12; frame += 1) {
        drawArt(frameCanvas, frame);
        const pixels = frameCanvas.getContext("2d").getImageData(0, 0, width, height).data;
        const palette = gif.quantize(pixels, 256, { format: "rgb444" });
        const indexed = gif.applyPalette(pixels, palette, "rgb444");
        encoder.writeFrame(indexed, width, height, { palette, delay: 100, repeat: frame === 0 ? 0 : -1, dispose: 1 });
        button.textContent = `Making GIF… ${frame + 1}/12`;
      }
      encoder.finish(); artDownload(new Blob([encoder.bytes()], { type: "image/gif" }), "urdu-poetry-poster.gif"); toast("Animated GIF saved");
    } catch (error) { toast("GIF export failed. Try a smaller picture or PNG instead."); }
    finally { button.disabled = false; button.textContent = "Save animated GIF"; drawArt(); }
  }
  function moveArtText(event) {
    const bounds = artCanvas.getBoundingClientRect();
    artState.x = Math.max(0.04, Math.min(0.96, (event.clientX - bounds.left) / bounds.width));
    artState.y = Math.max(0.05, Math.min(0.95, (event.clientY - bounds.top) / bounds.height));
    drawArt();
  }
  function redrawArtAfterFontLoad() {
    const font = fonts.find((item) => item.slug === $("#art-font").value);
    if (!font) { drawArt(); return; }
    loadCss(font);
    document.fonts.load(`64px ${JSON.stringify(font.family)}`).then(() => drawArt()).catch(() => drawArt());
  }
  function saveArtPng() {
    if (!artState.image) return;
    artCanvas.toBlob((blob) => { if (blob) artDownload(blob, "urdu-poetry-poster.png"); else toast("PNG export failed. Try another picture."); }, "image/png");
  }
  $("#art-image").addEventListener("change", (event) => loadArtImage(event.target.files?.[0]));
  $("#art-text").addEventListener("input", () => drawArt());
  $("#art-script").addEventListener("change", (event) => { if (event.target.value !== "manual") chooseArtScript(event.target.value); });
  $("#art-font").addEventListener("change", () => { $("#art-script").value = "manual"; redrawArtAfterFontLoad(); });
  $("#art-ratio").addEventListener("change", (event) => setArtRatio(event.target.value));
  $("#art-size").addEventListener("input", (event) => { $("#art-size-output").value = `${event.target.value}px`; drawArt(); });
  $("#art-spacing").addEventListener("input", (event) => { $("#art-spacing-output").value = `${(Number(event.target.value) / 10).toFixed(1)}×`; drawArt(); });
  $("#art-color").addEventListener("input", () => drawArt());
  $("#art-effect").addEventListener("change", refreshArtAnimation);
  $("#art-motion").addEventListener("change", refreshArtAnimation);
  $("#art-motion-search").addEventListener("input", renderArtMotionGallery);
  $("#art-motion-favorites-only").addEventListener("change", renderArtMotionGallery);
  $("#art-motion-gallery").addEventListener("click", (event) => {
    const favorite = event.target.closest("[data-favorite]");
    if (favorite) {
      const value = favorite.dataset.favorite;
      if (artMotionFavorites.has(value)) artMotionFavorites.delete(value); else artMotionFavorites.add(value);
      try { localStorage.setItem(artMotionFavoritesKey, JSON.stringify([...artMotionFavorites])); } catch {}
      favorite.textContent = artMotionFavorites.has(value) ? "★" : "☆";
      favorite.setAttribute("aria-pressed", String(artMotionFavorites.has(value)));
      const family = artMotionFamilies.find((item) => value.startsWith(`${item.id}-`));
      favorite.setAttribute("aria-label", `${artMotionFavorites.has(value) ? "Remove from" : "Add to"} favorites: ${family.name} · ${value.slice(family.id.length + 1)}`);
      renderArtMotionGallery(); return;
    }
    const preview = event.target.closest(".art-motion-preview");
    if (preview) { const card = preview.closest(".art-motion-card"); $("#art-motion").value = card.dataset.motion; artFrame = 0; refreshArtAnimation(); }
  });
  document.querySelectorAll("[data-art-align]").forEach((button) => button.addEventListener("click", () => {
    artState.alignment = button.dataset.artAlign;
    document.querySelectorAll("[data-art-align]").forEach((item) => { const active = item === button; item.classList.toggle("active", active); item.setAttribute("aria-pressed", String(active)); });
    drawArt();
  }));
  artCanvas.addEventListener("pointerdown", (event) => { artState.dragging = true; artCanvas.setPointerCapture(event.pointerId); moveArtText(event); });
  artCanvas.addEventListener("pointermove", (event) => { if (artState.dragging) moveArtText(event); });
  artCanvas.addEventListener("pointerup", () => { artState.dragging = false; });
  artCanvas.addEventListener("pointercancel", () => { artState.dragging = false; });
  artCanvas.addEventListener("keydown", (event) => {
    const moves = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] };
    if (!moves[event.key]) return;
    event.preventDefault(); artState.x = Math.max(0.04, Math.min(0.96, artState.x + moves[event.key][0])); artState.y = Math.max(0.05, Math.min(0.95, artState.y + moves[event.key][1])); drawArt();
  });
  $(".art-preview-wrap").addEventListener("dragover", (event) => event.preventDefault());
  $(".art-preview-wrap").addEventListener("drop", (event) => { event.preventDefault(); const file = [...(event.dataTransfer?.files || [])].find((item) => /^image\/(png|jpeg|webp)$/.test(item.type)); if (file) loadArtImage(file); });
  $("#art-save-png").addEventListener("click", saveArtPng);
  $("#art-save-gif").addEventListener("click", saveArtGif);
  document.addEventListener("visibilitychange", refreshArtAnimation);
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
    setArtRatio($("#art-ratio").value);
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
