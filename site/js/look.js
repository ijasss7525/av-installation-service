// The page opens at the top. Without this, browsers jump to where the visitor was before, or to the part named after
// the # in a shared link. Links from our own pages to a part, and the Back button, still go to their place.
(() => {
  const how = performance.getEntriesByType("navigation")[0]?.type;
  const ours = document.referrer.startsWith(location.origin + "/") && how === "navigate";
  const key = "at:" + location.pathname;
  let place = 0;
  try {
    if (how === "back_forward" || sessionStorage.getItem("again")) place = Number(sessionStorage.getItem(key)) || 0;
    sessionStorage.removeItem("again");
  } catch {}
  history.scrollRestoration = "manual";
  if (location.hash && !ours) history.replaceState(history.state, "", location.pathname + location.search);
  if (place) document.addEventListener("DOMContentLoaded", () => scrollTo({ top: place, behavior: "instant" }));
  addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(key, Math.round(scrollY));
    } catch {}
  });
  // Back to a page that the browser had kept: its 3D was switched off on leaving, so it starts again at the same place
  addEventListener("pageshow", (event) => {
    if (!event.persisted || !document.getElementById("model")) return;
    try {
      sessionStorage.setItem("again", "1");
    } catch {}
    location.reload();
  });
})();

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
