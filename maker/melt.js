// Each color on the page runs down into the next one. The drips are drawn here
// to fit how wide the page is, and they swing a little longer when it's scrolled.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  /**
   * What hangs from an edge [w] wide: where, half as wide as its neck and as the drop
   * at its end, how long it is, and how far to each side the edge gives way to it.
   */
  window.makerDrips = (w, seed) => {
    let s = seed * 7919 % 233280; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; r(); r();
    const big = Math.min(1.3, .58 + w / 2500), out = []; let x = (18 + 70 * r()) * big, n = Math.floor(r() * 3);
    while (x < w - 10) {
      const kind = n++ % 3, a = (kind === 0 ? 17 + 10 * r() : kind === 1 ? 10 + 5 * r() : 13 + 9 * r()) * big, l = (kind === 0 ? 94 + 50 * r() : kind === 1 ? 54 + 28 * r() : 29 + 11 * r()) * big;
      const side = (kind === 2 ? 58 + 34 * r() : 40 + 26 * r()) * big; out.push({ x, a, n: a * (kind === 2 ? .92 : kind === 1 ? .52 : .40), l, s: side, h: Math.min(l * .44, side * .8), k: .5 + r() * .9, off: kind === 0 && r() > .45 ? a * (.36 + .2 * r()) : 0, gap: (10 + 12 * r()) * big });
      x += side * 1.25 + (46 + 118 * r()) * big;
    }
    return out;
  };

  /** Draws the edge at [y] with all that hangs from it, from the right to the left, with whatever can draw lines and curves. */
  window.makerMelt = (to, all, y, w, much) => {
    to.L(w, y);
    for (let i = all.length - 1; i >= 0; i--) {
      const p = all[i], right = all[i + 1], left = all[i - 1], l = Math.max(p.a * 1.9, p.l * (1 + much * p.k)), n = p.n * (1 - Math.max(0, much) * .22), h = Math.min(p.h, l * .46), foot = y + l - p.a;
      const room = (a, b) => { const g = Math.abs(a.x - b.x) - a.n - b.n; return g < a.s + b.s ? g * a.s / (a.s + b.s) : a.s; }, sr = right ? room(p, right) : Math.min(p.s, Math.max(4, w - p.x - n)), sl = left ? room(p, left) : p.s, neck = Math.max(y + h, foot - p.a * 1.5);
      to.L(p.x + n + sr, y); to.C(p.x + n + sr * .42, y, p.x + n, y + h * .34, p.x + n, y + h); to.L(p.x + n, neck);
      to.C(p.x + n, neck + (foot - neck) * .55, p.x + p.a, foot - p.a * .62, p.x + p.a, foot); to.C(p.x + p.a, foot + p.a * .5523, p.x + p.a * .5523, foot + p.a, p.x, foot + p.a); to.C(p.x - p.a * .5523, foot + p.a, p.x - p.a, foot + p.a * .5523, p.x - p.a, foot);
      to.C(p.x - p.a, foot - p.a * .62, p.x - n, neck + (foot - neck) * .55, p.x - n, neck); to.L(p.x - n, y + h); to.C(p.x - n, y + h * .34, p.x - n - sl * .42, y, p.x - n - sl, y);
    }
    to.L(0, y);
  };
  /** Those that have let go already, just under the ones they came from. */
  window.makerLoose = (all, y, much) => all.filter(p => p.off).map(p => [p.x, y + p.l * (1 + much * p.k) + p.gap * (1 + Math.max(0, much)) + p.off, p.off]);

  const n = v => v.toFixed(1);
  function path(all, y, much) {
    let d = `M0 0H${all.w}`; window.makerMelt({ L: (x, y) => d += `L${n(x)} ${n(y)}`, C: (...v) => d += "C" + v.map(n).join(" ") }, all, y, all.w, much); d += "Z";
    for (const [x, cy, r] of window.makerLoose(all, y, much)) d += `M${n(x - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 1 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 1 ${n(-r * 2)} 0Z`;
    return d;
  }

  const all = [...document.querySelectorAll("svg.melt")].map(svg => ({ svg, line: svg.querySelector("path"), seed: +svg.dataset.seed, drips: [], seen: false }));
  function fit() { for (const m of all) { const w = m.svg.clientWidth; m.drips = window.makerDrips(w, m.seed); m.drips.w = w; m.svg.setAttribute("viewBox", `0 0 ${w} 300`); m.line.setAttribute("d", path(m.drips, 2, sway)); } }
  let sway = 0, speed = 0, going = false, last = 0;
  function frame(now) {
    let dt = Math.min((now - (last || now - 16)) / 1000, .05); last = now; while (dt > 0) { const t = Math.min(dt, 1 / 120); speed += (-85 * sway - 7 * speed) * t; sway += speed * t; dt -= t; }
    sway = Math.max(-.4, Math.min(1, sway)); for (const m of all) if (m.seen) m.line.setAttribute("d", path(m.drips, 2, sway));
    if (Math.abs(sway) + Math.abs(speed) * .05 < .004) { going = false; sway = speed = 0; return; } requestAnimationFrame(frame);
  }
  let was = scrollY; addEventListener("scroll", () => { const v = Math.max(-80, Math.min(80, scrollY - was)); was = scrollY; if (still.matches) return; speed += v * .045; if (!going) { going = true; last = 0; requestAnimationFrame(frame); } }, { passive: true });
  const watch = new IntersectionObserver(es => es.forEach(e => { all.find(m => m.svg === e.target).seen = e.isIntersecting; }), { rootMargin: "80px" }); all.forEach(m => watch.observe(m.svg));
  fit(); let wide = innerWidth; addEventListener("resize", () => { if (innerWidth !== wide) { wide = innerWidth; fit(); } });

  // Which version of each app is out, for the buttons. Without an answer they say what they said.
  for (const a of document.querySelectorAll("[data-repo]")) {
    const key = "maker-" + a.dataset.repo, say = v => { a.querySelector("span").textContent = "Download " + v; };
    let kept = null; try { kept = sessionStorage.getItem(key); } catch (e) {}
    if (kept) { say(kept); continue; }
    fetch(`https://api.github.com/repos/theglassmaker/${a.dataset.repo}/releases/latest`).then(r => r.ok ? r.json() : null).then(j => { const v = j && /^v?(\d[\d.]*)$/.exec(j.tag_name); if (!v) return; say(v[1]); try { sessionStorage.setItem(key, v[1]); } catch (e) {} }).catch(() => {});
  }
})();
