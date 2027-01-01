// The colour of the whole website. It runs before the page is drawn, so the colour never flashes.
// To start with another colour for everybody, change "blue" here: blue, sage, peach, lavender or red.
(() => {
  const all = ["blue", "sage", "peach", "lavender", "red"];
  const root = document.documentElement;
  let look = new URLSearchParams(location.search).get("look");
  try {
    look ||= localStorage.getItem("look");
  } catch {}
  root.dataset.look = all.includes(look) ? look : "blue";

  const mark = () =>
    document
      .querySelectorAll("[data-look-to]")
      .forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.lookTo === root.dataset.look)));
  const links = () =>
    document.querySelectorAll('a[href^="expertise.html"], a[href^="index.html"]').forEach((a) => {
      const url = new URL(a.getAttribute("href"), "https://x/");
      url.searchParams.set("look", root.dataset.look);
      a.setAttribute("href", url.pathname.slice(1) + url.search + url.hash);
    });
  document.addEventListener("DOMContentLoaded", () => {
    mark();
    links();
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-look-to]");
    const box = document.getElementById("looks");
    if (box && !event.target.closest?.("#looks summary")) box.open = false;
    if (!button) return;
    root.dataset.look = button.dataset.lookTo;
    try {
      localStorage.setItem("look", root.dataset.look);
    } catch {}
    mark();
    links();
    document.dispatchEvent(new CustomEvent("look", { detail: root.dataset.look }));
  });
})();
