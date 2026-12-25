// The app's mini player, on the page. The page is the book: its sections are
// the chapters, the wavy line is how far down you are, and the play button
// reads the page to you, slowly, until you take over. Press its left end and
// the chapters come up out of the same piece of glass.
(() => {
  const root = document.getElementById("player");
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const words = JSON.parse(document.getElementById("words").textContent);
  const page = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");
  const parts = [...document.querySelectorAll("[data-title]")];
  const pane = $(".pane"), what = $(".what"), art = $(".art"), title = $("strong"), line = $("small"), list = $(".chapters ol"), sheet = $(".chapters");
  const wave = $(".wave"), done = $(".done"), rest = $(".rest"), play = $(".play");
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const pace = () => (innerWidth > 860 ? 128 : 104); // px a second, read aloud
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
  const room = () => Math.max(1, page.scrollHeight - innerHeight);

  // ---- the chapters ----
  list.innerHTML = parts.map((p) => `<li><a href="#${p.id}"><span></span><time></time></a></li>`).join("");
  const links = [...list.querySelectorAll("a")];
  parts.forEach((p, i) => { links[i].firstChild.textContent = p.dataset.title; });
  let opened = false;
  function open(on) {
    if (on === opened) return;
    opened = on;
    what.setAttribute("aria-expanded", String(on));
    list.inert = !on;
    root.classList.toggle("opened", on);
    root.classList.toggle("closing", !on);
    clearTimeout(open.end);
    if (!on) open.end = setTimeout(() => root.classList.remove("closing"), 560);
    root.style.setProperty("--open", on ? Math.min(list.scrollHeight, innerHeight - 130) + "px" : "0px");
    if (on) links[here].scrollIntoView({ block: "nearest", behavior: "instant" });
    bend();
  }
  list.inert = true;
  what.addEventListener("click", () => open(!opened));
  $(".list").addEventListener("click", () => open(!opened));
  list.addEventListener("click", (e) => { if (e.target.closest("a")) { stop(); open(false); } });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && opened) { open(false); what.focus(); } });
  addEventListener("pointerdown", (e) => { if (opened && !root.contains(e.target)) open(false); });

  // ---- where the page is ----
  let here = -1;
  function tone(p) {
    const [bar, ink, lit, litInk] = p.dataset.tone.split("|");
    for (const [k, v] of [["--bar", bar], ["--bar-ink", ink], ["--lit", lit], ["--lit-ink", litInk]]) root.style.setProperty(k, v);
  }
  function cover(name) {
    if (art.dataset.now === name) return;
    art.dataset.now = name;
    const old = [...art.children], next = new Image(96, 96);
    next.alt = "";
    next.src = art.dataset.from + name + ".webp";
    art.prepend(next);
    old.forEach((o) => { o.classList.add("leaving"); setTimeout(() => o.remove(), 460); });
  }
  function where() {
    const reading = innerHeight * 0.45, under = innerHeight - 52;
    let now = 0, behind = 0;
    parts.forEach((p, i) => {
      const top = p.getBoundingClientRect().top;
      if (top <= reading) now = i;
      if (top <= under) behind = i;
    });
    if (scrollY >= room() - 2) now = parts.length - 1;
    if (root.dataset.behind !== String(behind)) { root.dataset.behind = behind; tone(parts[behind]); }
    if (now !== here) {
      here = now;
      title.textContent = parts[now].dataset.title;
      cover(parts[now].dataset.cover);
      links.forEach((a, i) => { a.classList.toggle("on", i === now); if (i === now) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    }
    const left = (room() - scrollY) / pace();
    line.textContent = left < 1 ? words.over : words.line.replace("{0}", now + 1).replace("{1}", parts.length).replace("{2}", clock(left));
  }
  addEventListener("glassbook:tone", () => { root.dataset.behind = ""; here = -1; where(); });

  // ---- the line ----
  let width = 0, amp = 0, phase = 0, last = 0, running = false, moved = -1e9;
  function draw() {
    const head = width * clamp(scrollY / room()), end = Math.max(0, head - 3), k = (2 * Math.PI) / 19;
    let d = "";
    if (end > 2) for (let x = 1.3; ; x = Math.min(end, x + 2)) { d += (d ? "L" : "M") + x.toFixed(1) + " " + (4.5 + 1.9 * amp * Math.sin(k * x - phase)).toFixed(2); if (x >= end) break; }
    done.setAttribute("d", d);
    rest.setAttribute("d", head + 3 < width - 1 ? `M${(head + 3).toFixed(1)} 4.5H${(width - 1.3).toFixed(1)}` : "");
  }

  // ---- reading itself out ----
  let playing = false, at = 0;
  function stop() { if (!playing) return; playing = false; root.classList.remove("playing"); play.setAttribute("aria-label", words.play); kick(); }
  play.addEventListener("click", () => {
    if (playing) return stop();
    open(false);
    if (scrollY >= room() - 2) scrollTo({ top: 0, behavior: "instant" });
    // Where nothing should move by itself, it goes to the next chapter instead.
    if (still.matches) { parts[Math.min(parts.length - 1, here + 1)].scrollIntoView(); return; }
    playing = true;
    at = scrollY;
    root.classList.add("playing");
    play.setAttribute("aria-label", words.pause);
    kick();
  });
  for (const type of ["wheel", "touchmove"]) addEventListener(type, stop, { passive: true });
  addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key) && !root.contains(e.target)) stop(); });

  function loop(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (playing) {
      at = Math.min(room(), at + pace() * dt);
      scrollTo({ top: at, behavior: "instant" });
      if (at >= room()) stop();
    }
    const busy = playing || now - moved < 220;
    amp += ((busy && !still.matches ? 1 : 0) - amp) * Math.min(1, dt * 8);
    if (!busy && amp < 0.004) amp = 0;
    phase += dt * 4.4;
    draw();
    if (busy || amp) requestAnimationFrame(loop); else { running = false; last = 0; }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(loop); } }

  // ---- the glass ----
  // Where the browser can bend what's behind an element (Chrome's can), the
  // bar does: a map of how far each pixel is pulled in from the edge, handed
  // over as a filter. Elsewhere it blurs, and that's the stylesheet's.
  const canBend = !!(window.chrome || (navigator.userAgentData && navigator.userAgentData.brands.some((b) => b.brand === "Chromium"))) && CSS.supports("backdrop-filter", "url(#a) blur(1px)");
  let svg = null;
  const maps = {};
  function lens(w, h, r) {
    if (!w || !h) return "";
    const id = `glass-${w}-${h}`;
    if (maps[id]) return id;
    if (!svg) { document.body.insertAdjacentHTML("beforeend", '<svg width="0" height="0" style="position:absolute" aria-hidden="true"></svg>'); svg = document.body.lastElementChild; }
    const c = document.createElement("canvas"), g = c.getContext("2d"), px = g.createImageData(w, h), band = 18, pull = 24;
    c.width = w;
    c.height = h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - r), qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy), e = r - out - Math.min(Math.max(qx, qy), 0);
      let nx = 0, ny = 0;
      if (out > 0) { nx = ox / out; ny = oy / out; } else if (qx > qy) nx = 1; else ny = 1;
      const f = (1 - clamp(e / band)) ** 2.2, i = (y * w + x) * 4;
      px.data[i] = 128 - 127 * nx * Math.sign(x + 0.5 - w / 2) * f;
      px.data[i + 1] = 128 - 127 * ny * Math.sign(y + 0.5 - h / 2) * f;
      px.data[i + 3] = 255;
    }
    g.putImageData(px, 0, 0);
    svg.insertAdjacentHTML("beforeend", `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feGaussianBlur in="SourceGraphic" stdDeviation="${h > 100 ? 7 : 3}" result="soft"/><feDisplacementMap in="soft" in2="map" scale="${pull * 2}" xChannelSelector="R" yChannelSelector="G" result="bent"/><feColorMatrix in="bent" type="saturate" values="1.6"/></filter>`);
    maps[id] = true;
    return id;
  }
  function bend() {
    if (!canBend) return;
    pane.style.backdropFilter = "";
    clearTimeout(bend.soon);
    // It's still growing or shrinking: wait for it.
    bend.soon = setTimeout(() => { const b = pane.getBoundingClientRect(); pane.style.backdropFilter = `url(#${lens(Math.round(b.width), Math.round(b.height), 34)})`; }, 600);
  }

  function measure() {
    width = wave.getBoundingClientRect().width;
    wave.setAttribute("viewBox", `0 0 ${width} 9`);
    parts.forEach((p, i) => { links[i].lastChild.textContent = clock(p.offsetHeight / pace()); });
    if (opened) open(false);
    where();
    draw();
    bend();
  }
  addEventListener("scroll", () => { moved = performance.now(); where(); kick(); }, { passive: true });
  addEventListener("resize", measure);
  if (document.fonts) document.fonts.ready.then(measure);
  addEventListener("load", measure);
  measure();
  root.classList.add("ready");
})();
