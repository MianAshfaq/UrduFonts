(() => {
  const BATCH_SIZE = 36;
  const defaultSample = "اردو زبان بہت خوبصورت ہے";
  const state = { fonts: [], filtered: [], rendered: 0, letter: "All", query: "", sample: defaultSample };
  const grid = document.querySelector("#font-grid");
  const template = document.querySelector("#font-card-template");
  const search = document.querySelector("#font-search");
  const sampleInput = document.querySelector("#sample-input");
  const resultCount = document.querySelector("#result-count");
  const emptyState = document.querySelector("#empty-state");
  const loadMore = document.querySelector("#load-more");
  const alphabet = document.querySelector("#alphabet");
  const toast = document.querySelector("#toast");
  const loadedCss = new Set();
  let toastTimer;

  const baseUrl = new URL("./", window.location.href);
  const absolute = (path) => new URL(path, baseUrl).href;
  const htmlSnippet = (font) => `<link rel="stylesheet" href="${absolute(font.css)}">`;
  const cssSnippet = (font) => `font-family: "${font.family.replaceAll('"', '\\"')}";`;

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    showToast(`${label} copied`);
  }

  function loadFontCss(font) {
    if (loadedCss.has(font.css)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = font.css;
    document.head.append(link);
    loadedCss.add(font.css);
  }

  const observer = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      loadFontCss(entry.target._fontData);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: "350px 0px" }) : null;

  function makeCard(font, visibleIndex) {
    const card = template.content.firstElementChild.cloneNode(true);
    card._fontData = font;
    card.querySelector(".font-index").textContent = String(visibleIndex + 1).padStart(3, "0");
    card.querySelector("h3").textContent = font.name;
    card.querySelector(".font-meta").textContent = `${font.styleName} · ${font.sizeLabel} · Credit: ${font.credit}`;
    const preview = card.querySelector(".font-preview");
    preview.textContent = state.sample || defaultSample;
    preview.style.fontFamily = JSON.stringify(font.family);
    card.querySelector(".copy-name").addEventListener("click", () => copyText(font.family, "Font name"));
    card.querySelector(".copy-css").addEventListener("click", () => copyText(cssSnippet(font), "CSS"));
    card.querySelector(".copy-html").addEventListener("click", () => copyText(htmlSnippet(font), "HTML link"));
    const pageLink = card.querySelector(".preview-link");
    pageLink.href = font.preview;
    const download = card.querySelector(".download-link");
    download.href = font.download;
    download.title = "Download TTF font";
    if (observer) observer.observe(card); else loadFontCss(font);
    return card;
  }

  function renderNext() {
    const end = Math.min(state.rendered + BATCH_SIZE, state.filtered.length);
    const fragment = document.createDocumentFragment();
    for (let index = state.rendered; index < end; index += 1) fragment.append(makeCard(state.filtered[index], index));
    grid.append(fragment);
    state.rendered = end;
    loadMore.hidden = state.rendered >= state.filtered.length;
  }

  function applyFilters() {
    const query = state.query.trim().toLocaleLowerCase();
    state.filtered = state.fonts.filter((font) => {
      const matchesLetter = state.letter === "All" || font.group === state.letter;
      const haystack = `${font.name} ${font.family} ${font.slug} ${font.styleName}`.toLocaleLowerCase();
      return matchesLetter && (!query || haystack.includes(query));
    });
    grid.replaceChildren();
    state.rendered = 0;
    emptyState.hidden = state.filtered.length > 0;
    grid.hidden = state.filtered.length === 0;
    resultCount.textContent = `${state.filtered.length.toLocaleString()} font${state.filtered.length === 1 ? "" : "s"} found`;
    renderNext();
  }

  function buildAlphabet() {
    const groups = new Set(state.fonts.map((font) => font.group));
    ["All", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Other"].forEach((letter) => {
      if (letter !== "All" && !groups.has(letter)) return;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = letter === "Other" ? "#" : letter;
      button.title = letter;
      button.className = letter === "All" ? "active" : "";
      button.addEventListener("click", () => {
        state.letter = letter;
        alphabet.querySelectorAll("button").forEach((item) => item.classList.toggle("active", item === button));
        applyFilters();
      });
      alphabet.append(button);
    });
  }

  function setupTheme() {
    const stored = localStorage.getItem("urdufonts-theme");
    const preferred = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.dataset.theme = stored || preferred;
    document.querySelector("#theme-toggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("urdufonts-theme", next);
    });
  }

  search.addEventListener("input", () => { state.query = search.value; applyFilters(); });
  sampleInput.addEventListener("input", () => {
    state.sample = sampleInput.value;
    grid.querySelectorAll(".font-preview").forEach((node) => { node.textContent = state.sample || defaultSample; });
  });
  document.querySelector("#clear-filters").addEventListener("click", () => {
    search.value = "";
    state.query = "";
    state.letter = "All";
    alphabet.querySelectorAll("button").forEach((button, index) => button.classList.toggle("active", index === 0));
    applyFilters();
  });
  loadMore.addEventListener("click", renderNext);
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !/input|textarea/i.test(document.activeElement.tagName)) {
      event.preventDefault();
      search.focus();
    }
  });

  setupTheme();
  fetch("data/fonts.json")
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((fonts) => {
      state.fonts = fonts;
      state.filtered = fonts;
      document.querySelector("#hero-count").textContent = fonts.length.toLocaleString();
      buildAlphabet();
      applyFilters();
      grid.setAttribute("aria-busy", "false");
    })
    .catch(() => {
      resultCount.textContent = "The font database could not be loaded.";
      grid.setAttribute("aria-busy", "false");
      emptyState.hidden = false;
    });
})();
