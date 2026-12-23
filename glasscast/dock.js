// The app's two bars, on the page: the mini player over the tab bar, in glass
// that takes the color of whatever you've scrolled to. Same morph as the
// app's. One value, p (0 = card, 1 = bubble), drives the player: scroll down
// and it shrinks to its icon, then drops into a cookie beside the tab bar,
// which makes room. Scroll up and it all runs back. The wavy line and the
// bubble's ring show how far down the page you are.
(() => {
  const dock = document.getElementById("dock");
  if (!dock) return;
  const $ = (s) => dock.querySelector(s);
  const bg = $(".mini-bg"), shadow = $(".mini-shadow"), card = $(".mini-card"), row = $(".mini-row"), art = $(".mini-art");
  const ring = $(".mini-ring"), track = $(".track"), arc = $(".arc"), bubble = $(".mini-bubble");
  const wave = $(".mini-wave"), played = $(".played"), rest = $(".rest"), dot = $(".dot");
  const tabs = $(".tabs"), tabsBg = $(".tabs-bg"), lit = $(".lit"), links = [...tabs.querySelectorAll("a")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const page = document.documentElement;
  const sea = () => page.dataset.look === "sea";

  // The app's numbers, in px.
  const CARD_H = 68, CARD_CORNER = 30, BUBBLE = 60, INSET = 7, ART = 46, ART_CORNER = 14, ART_LEAD = 11, DOCK_H = 134;
  const STROKE = 3.5, DRIFT = 40, STIFFNESS = 300, THRESHOLD = 48;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

  // The bubble's shape: seven rounded sides, from twelve o'clock clockwise, so
  // a dash from 0 reads as progress from the top (CookieShape.kt).
  function cookieEdge(a) {
    const lobe = (2 * Math.PI) / 7, t = Math.abs(a - lobe * Math.floor(a / lobe + 0.5)), R = 0.39777;
    if (t <= 0.3076) return 0.60223 * Math.cos(t) + Math.sqrt(Math.max(R * R - (0.60223 * Math.sin(t)) ** 2, 0));
    const f = lobe / 2 - t;
    return 1.29396 * Math.cos(f) - Math.sqrt(Math.max(R * R - (1.29396 * Math.sin(f)) ** 2, 0));
  }
  // Sea Glass has the app's pebble instead: a circle whose edge wanders.
  const pebbleEdge = (a) => 0.93 + 0.048 * Math.sin(2 * a + 1.1) + 0.02 * Math.sin(3 * a + 2.4);
  function shape(size, inset, turn, grow) {
    const c = size / 2, edge = sea() ? pebbleEdge : cookieEdge;
    let d = "";
    for (let i = 0; i <= 126; i++) {
      const t = -Math.PI / 2 + (2 * Math.PI * i) / 126, r = (c - inset) * (1 + (edge(t - turn) - 1) * grow);
      d += (i ? "L" : "M") + (c + r * Math.cos(t)).toFixed(2) + " " + (c + r * Math.sin(t)).toFixed(2);
    }
    return d + "Z";
  }

  function frame(p, width) {
    const a = clamp(p / 0.5), b = clamp((p - 0.42) / 0.58), left = (width - CARD_H) * a, inset = (CARD_H - ART) / 2;
    let box = { x: left, y: 0, w: width - left, h: CARD_H }, radius = CARD_CORNER + (CARD_H / 2 - CARD_CORNER) * a;
    let pic = { x: ART_LEAD + (width - CARD_H + inset - ART_LEAD) * a, y: inset, s: ART };
    if (b > 0 && a >= 1) {
      const cx = width - CARD_H / 2 + (CARD_H / 2 - BUBBLE / 2) * b, cy = CARD_H / 2 + (DOCK_H - BUBBLE / 2 - CARD_H / 2) * b * b * (3 - 2 * b), side = CARD_H + (BUBBLE - CARD_H) * b;
      box = { x: cx - side / 2, y: cy - side / 2, w: side, h: side };
      radius = side / 2;
      const s = ART + (BUBBLE - INSET * 2 - ART) * b;
      pic = { x: cx - s / 2, y: cy - s / 2, s };
    }
    return { box, radius, b: a >= 1 ? b : 0, pic };
  }

  let target = 0, pos = 0, vel = 0, travel = 0, lastY = scrollY, lastScroll = -1e9;
  let spin = 0, waveClock = 0, amp = 0, waveWidth = 0, running = false, lastFrame = 0, width = 0;

  const progress = () => {
    const room = page.scrollHeight - innerHeight;
    return room > 0 ? clamp(scrollY / room) : 0;
  };

  function setTucked(on) {
    const next = on ? 1 : 0;
    if (next === target) return;
    target = next;
    bubble.hidden = !on;
    dock.classList.toggle("tucked", on);
    layTabs();
    if (still.matches) { pos = target; vel = 0; }
    kick();
  }

  // Critically damped, like the app's: it must never overshoot.
  function spring(dt) {
    const w = Math.sqrt(STIFFNESS), x = pos - target, c = vel + w * x, e = Math.exp(-w * dt);
    pos = target + (x + c * dt) * e;
    vel = (c - w * (x + c * dt)) * e;
    if (Math.abs(pos - target) < 1e-4 && Math.abs(vel) < 1e-3) { pos = target; vel = 0; }
  }

  function drawWave(done) {
    const w = waveWidth;
    if (!w) return;
    const a = 1.8 * amp, k = (2 * Math.PI) / 18, phase = ((waveClock % 1.4) / 1.4) * 2 * Math.PI, head = w * done, end = Math.max(0, head - 3);
    let d = "";
    if (end > 2.6) {
      let x = 1.3;
      d = "M" + x.toFixed(1) + " " + (4 + a * Math.sin(k * x - phase)).toFixed(2);
      while (x < end) { x = Math.min(end, x + 2); d += "L" + x.toFixed(1) + " " + (4 + a * Math.sin(k * x - phase)).toFixed(2); }
    }
    played.setAttribute("d", d);
    const from = head + 3, to = w - 5.2;
    rest.style.display = from < to ? "" : "none";
    rest.setAttribute("x1", from.toFixed(1));
    rest.setAttribute("x2", to.toFixed(1));
    dot.setAttribute("cx", (w - 1.3).toFixed(1));
  }

  function render() {
    const p = clamp(pos), f = frame(p, width), done = progress(), turn = (spin / 9) * ((2 * Math.PI) / 7) * 2;
    bg.style.opacity = clamp(1 - (f.b - 0.55) / 0.4);
    bg.style.transform = `translate(${f.box.x}px, ${f.box.y}px)`;
    bg.style.width = f.box.w + "px";
    bg.style.height = f.box.h + "px";
    bg.style.borderRadius = f.radius + "px";
    row.style.opacity = clamp(1 - p / 0.28);
    row.style.transform = `translateX(${p * DRIFT}px)`;
    card.style.visibility = p < 0.35 ? "visible" : "hidden";

    // The icon is the one part that travels: a rounded square, then a circle,
    // and then the cookie grows out of it.
    art.style.transform = `translate(${f.pic.x}px, ${f.pic.y}px)`;
    art.style.width = art.style.height = f.pic.s + "px";
    if (f.b < 0.4) {
      art.style.clipPath = "none";
      art.style.borderRadius = ART_CORNER + (f.pic.s / 2 - ART_CORNER) * clamp(p / 0.6) + "px";
    } else {
      art.style.borderRadius = "0";
      art.style.clipPath = `path("${shape(f.pic.s, 0, turn, (f.b - 0.4) / 0.6)}")`;
    }
    shadow.style.opacity = f.b;
    shadow.style.transform = `translate(${f.box.x}px, ${f.box.y}px)`;
    shadow.style.width = shadow.style.height = f.box.w + "px";

    const seen = clamp((f.b - 0.6) / 0.4);
    ring.style.display = seen ? "block" : "none";
    if (seen) {
      ring.style.opacity = seen;
      ring.style.transform = `translate(${f.box.x}px, ${f.box.y}px)`;
      ring.setAttribute("width", f.box.w);
      ring.setAttribute("height", f.box.h);
      const d = shape(f.box.w, STROKE / 2, turn, 1);
      track.setAttribute("d", d);
      arc.setAttribute("d", d);
      const len = arc.getTotalLength();
      arc.style.display = done > 0.004 ? "" : "none";
      arc.style.strokeDasharray = `${len * done} ${len}`;
    }
    if (p < 0.35) drawWave(done);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000), scrolling = now - lastScroll < 220;
    lastFrame = now;
    if (still.matches) { pos = target; vel = 0; amp = 0; }
    else {
      spring(dt);
      amp += ((scrolling ? 1 : 0) - amp) * Math.min(1, dt * 9);
      if (amp < 0.002 && !scrolling) amp = 0;
      if (amp > 0) waveClock += dt;
      if (target === 1) spin += dt;
    }
    render();
    if (pos !== target || vel !== 0) { bend(false); requestAnimationFrame(loop); }
    else {
      bend(true);
      if (amp > 0 || scrolling) requestAnimationFrame(loop);
      else if (!still.matches && target === 1) setTimeout(() => requestAnimationFrame(loop), 1000 / 30);
      else { running = false; lastFrame = 0; }
    }
  }
  function kick() {
    if (running) return;
    running = true;
    requestAnimationFrame(loop);
  }

  // ---- the tab bar ----
  let on = -1;
  const pen = document.createElement("canvas").getContext("2d");
  function layTabs() {
    const tucked = dock.classList.contains("tucked"), w = (tucked ? width - BUBBLE - 7 : width) - 14, n = links.length;
    let wide = w / n;
    if (on >= 0 && !tucked) {
      const label = links[on].querySelector("span");
      pen.font = getComputedStyle(links[on]).font;
      wide = Math.max(w / n, pen.measureText(label.textContent).width + 23 + 8 + 32);
    }
    const slim = on >= 0 ? (w - wide) / (n - 1) : w / n;
    let x = 7;
    links.forEach((a, i) => {
      const mine = i === on ? wide : slim;
      a.style.width = mine + "px";
      a.style.transform = `translateX(${x}px)`;
      if (i === on) {
        const pill = tucked ? Math.min(mine, 54) : mine;
        lit.style.width = pill + "px";
        lit.style.transform = `translateX(${x + (mine - pill) / 2}px)`;
      }
      x += mine;
    });
  }

  // ---- which part of the page is behind it ----
  const parts = [...document.querySelectorAll("[data-tone]")].filter((e) => e !== dock);
  function where() {
    const line = innerHeight * 0.72;
    let here = parts[0];
    for (const s of parts) if (s.getBoundingClientRect().top <= line) here = s;
    if (dock.dataset.tone !== here.dataset.tone) dock.dataset.tone = here.dataset.tone;
    const middle = innerHeight * 0.45;
    let reading = parts[0];
    for (const s of parts) if (s.getBoundingClientRect().top <= middle) reading = s;
    const i = links.findIndex((a) => a.dataset.tab === reading.dataset.tab);
    if (i !== on) {
      on = i;
      links.forEach((a, k) => { a.classList.toggle("on", k === i); if (k === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      dock.classList.toggle("any", i >= 0);
      layTabs();
    }
  }

  // ---- the glass ----
  // Where the browser can bend what's behind an element (Chrome's can), the
  // bars do it for real: a map of how far each pixel is pulled in from the
  // edge, handed to the browser as a filter. Elsewhere they blur, and that's
  // the stylesheet's.
  const canBend = !!(window.chrome || (navigator.userAgentData && navigator.userAgentData.brands.some((b) => b.brand === "Chromium"))) && CSS.supports("backdrop-filter", "url(#a) blur(1px)");
  const NS = "http://www.w3.org/2000/svg";
  let svg = null, bent = null;
  const maps = {};
  function lens(w, h, r) {
    const id = `glass-${w}-${h}`;
    if (maps[id]) return id;
    if (!svg) {
      svg = document.createElementNS(NS, "svg");
      svg.setAttribute("width", 0);
      svg.setAttribute("height", 0);
      svg.style.position = "absolute";
      svg.setAttribute("aria-hidden", "true");
      document.body.append(svg);
    }
    const c = document.createElement("canvas"), g = c.getContext("2d"), px = g.createImageData(w, h), band = 17, pull = 22;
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
    svg.insertAdjacentHTML("beforeend", `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="soft"/><feDisplacementMap in="soft" in2="map" scale="${pull * 2}" xChannelSelector="R" yChannelSelector="G" result="bent"/><feColorMatrix in="bent" type="saturate" values="1.5"/></filter>`);
    maps[id] = true;
    return id;
  }
  function bend(settled) {
    if (!canBend || sea()) settled = false;
    const state = settled ? `${target}-${Math.round(width)}` : "";
    if (state === bent) return;
    bent = state;
    if (!settled) { bg.style.backdropFilter = tabsBg.style.backdropFilter = ""; return; }
    const w = Math.round(target ? width - BUBBLE - 7 : width);
    clearTimeout(bend.soon);
    // The tab bar is still easing to its new width: wait for it.
    bend.soon = setTimeout(() => {
      if (bent !== state) return;
      tabsBg.style.backdropFilter = `url(#${lens(w, 60, 30)})`;
      if (!target) bg.style.backdropFilter = `url(#${lens(w, 68, 30)})`;
    }, 420);
  }

  // On a short window the open player would sit on the download button, so the
  // page starts with it tucked away there.
  const low = () => innerHeight < 780;

  // Tuck on a deliberate scroll, not a twitch: 48px in one direction, and
  // changing direction starts the count over.
  addEventListener("scroll", () => {
    const y = scrollY, dy = y - lastY;
    lastY = y;
    if ((dy > 0 && travel < 0) || (dy < 0 && travel > 0)) travel = 0;
    travel += dy;
    if (y < 24) { setTucked(low()); travel = 0; }
    else if (travel > THRESHOLD) { setTucked(true); travel = 0; }
    else if (travel < -THRESHOLD) { setTucked(false); travel = 0; }
    lastScroll = performance.now();
    where();
    kick();
  }, { passive: true });

  bubble.addEventListener("click", () => {
    travel = 0;
    setTucked(false);
    card.focus({ preventScroll: true });
  });

  function measure() {
    width = dock.clientWidth;
    waveWidth = wave.getBoundingClientRect().width || width - 140;
    wave.setAttribute("viewBox", `0 0 ${waveWidth} 8`);
    bent = null;
    where();
    layTabs();
    kick();
  }
  addEventListener("resize", measure);
  addEventListener("glasscast:look", () => { bent = null; layTabs(); kick(); });
  addEventListener("glasscast:tone", where);
  if (document.fonts) document.fonts.ready.then(layTabs);

  // Arriving partway down the page (a link, or coming back), start tucked.
  if (scrollY > 120 || low()) { target = pos = 1; bubble.hidden = false; dock.classList.add("tucked"); }
  measure();
  dock.classList.add("ready");
})();
