(() => {
  const font = window.FONT_DATA;
  const root = new URL("../", window.location.href);
  const absolute = (path) => new URL(path, root).href;
  const htmlSnippet = `<link rel="stylesheet" href="${absolute(font.css)}">`;
  const cssSnippet = `font-family: "${font.family.replaceAll('"', '\\"')}";`;
  const toast = document.querySelector("#toast");
  let timer;

  document.querySelector("#html-code").textContent = htmlSnippet;
  document.querySelector("#css-code").textContent = cssSnippet;
  document.querySelector("#detail-preview").style.fontFamily = JSON.stringify(font.family);

  async function copy(text, label) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    toast.textContent = `${label} copied`;
    toast.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => copy(button.dataset.copy === "html" ? htmlSnippet : cssSnippet, button.dataset.copy.toUpperCase()));
  });

  const stored = localStorage.getItem("urdufonts-theme");
  const preferred = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = stored || preferred;
  document.querySelector("#theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("urdufonts-theme", next);
  });
})();

