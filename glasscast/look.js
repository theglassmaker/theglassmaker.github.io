// The Sea Glass switch. Turning it on sets <html data-look="sea"> (sea.css
// does the rest), swaps each picture for its Sea Glass screenshot, and
// remembers the choice. Where the browser can, the new look spreads out from
// the switch in a circle, as if the page were turning to paper.
//
// ?look=sea (or ?look=material) in the address picks a look for a link.
(() => {
  const root = document.documentElement;
  const toggle = document.querySelector(".look-switch");
  if (!toggle) return;
  const meta = document.querySelector('meta[name="theme-color"]');
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const pictures = [...document.querySelectorAll("img[data-sea]")];
  pictures.forEach((img) => { img.dataset.material = img.getAttribute("src"); });

  const isSea = () => root.dataset.look === "sea";

  // Fetch what Sea Glass shows first ahead of the switch, so the circle opens
  // on a finished page.
  let primed = false;
  function prime() {
    if (primed) return;
    primed = true;
    pictures.slice(0, 2).forEach((img) => { new Image().src = img.dataset.sea; });
    document.querySelectorAll("img.pebble").forEach((img) => { img.loading = "eager"; });
    if (document.fonts) document.fonts.load('400 48px "Newsreader"').catch(() => {});
  }

  function paint(sea) {
    if (sea) root.dataset.look = "sea";
    else delete root.dataset.look;
    pictures.forEach((img) => {
      const src = sea ? img.dataset.sea : img.dataset.material;
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
    });
    toggle.setAttribute("aria-checked", String(sea));
    if (meta) meta.content = sea ? "#f4f5f0" : "#fbe28c";
    dispatchEvent(new Event("glasscast:look"));
  }

  function remember(sea) {
    try { localStorage.setItem("glasscast-look", sea ? "sea" : "material"); } catch (e) { /* private window: just this visit */ }
  }

  // Wait (briefly) for the pictures on screen, so the new page is whole when
  // the circle opens.
  function settled() {
    const onScreen = pictures.filter((img) => {
      const r = img.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    const waits = onScreen.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()));
    return Promise.race([Promise.all(waits), new Promise((done) => setTimeout(done, 600))]);
  }

  toggle.addEventListener("click", () => {
    const sea = !isSea();
    if (sea) prime();
    remember(sea);
    if (!document.startViewTransition || reduce.matches) {
      paint(sea);
      return;
    }
    const r = toggle.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const change = document.startViewTransition(async () => {
      paint(sea);
      await settled();
    });
    change.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 820, easing: "cubic-bezier(0.22, 0.8, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(() => {});
  });
  toggle.addEventListener("pointerenter", prime, { once: true });
  toggle.addEventListener("focus", prime, { once: true });

  // The look chosen before (set in <head>, before the first paint).
  paint(isSea());
  if (isSea()) prime();
})();
