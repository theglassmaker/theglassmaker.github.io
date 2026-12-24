// The room round the TV. It takes its colors from what's on the screen, the lamp
// does light and dark for both, and going down the page goes through an evening:
// a show, the weather, the looks, the menus, and the screensaver.
(() => {
  const $ = (s, from = document) => from.querySelector(s), $$ = (s, from = document) => [...from.querySelectorAll(s)];
  const room = $(".room"), still = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 860px)");
  const tv = typeof TV === "undefined" ? null : TV;
  let here = "colors", sky = "SNOW", lit = false, touched = false;

  // The remote, a second time: under the words on a phone, where the TV is at the top.
  const near = $(".near"); if (near) near.append($(".hand .remote").cloneNode(true));

  // ------------------------------------------------------------- the colors
  const { hex, css, tone, lch } = Tone;
  function paint(show) {
    const [ac, ah] = lch(hex(show.accent)), [fc, fh] = lch(hex(show.foot)), t = (h, c, l) => css(tone(h, c, l)), A = Math.min(ac * 1.05, 54), F = Math.min(Math.max(fc, 8) * 1.2, 40);
    const outside = here === "weather", pale = outside ? lit && !["RAIN", "STORM", "NIGHT"].includes(sky) : lit;
    const c = here === "night" ? { wall: "#1b1836", disc: "#292452", in: "#332d63", floor: "#121026", ink: "#ffffff", soft: "#c6c0e4", button: "#ffdf92", on: "#2a2150" }
      : pale ? { wall: t(ah, Math.min(A, 24), 86), disc: t(ah, Math.min(A, 38), 76), in: t(ah, Math.min(A, 34), 81), floor: t(ah, Math.min(A, 26), 74), ink: t(ah, 22, 12), soft: t(ah, 22, 25), button: t(ah, Math.min(A, 50), 34), on: t(ah, 5, 98) }
      : { wall: t(fh, F * .92, 22), disc: t(ah, A, 43), in: t(ah, A, 50), floor: t(fh, F * .85, 14), ink: "#ffffff", soft: t(fh, Math.min(F, 14), 86), button: t(ah, Math.min(A, 22), 90), on: t(ah, Math.min(A, 30), 17) };
    const s = room.style; for (const [k, v] of [["--wall", c.wall], ["--disc", c.disc], ["--disc-in", c.in], ["--floor", c.floor], ["--ink", c.ink], ["--soft", c.soft], ["--button", c.button], ["--on-button", c.on]]) s.setProperty(k, v);
    const bar = $('meta[name="theme-color"]'); if (bar) bar.content = c.wall;
  }
  let shown = null;
  const repaint = () => shown && paint(shown);

  // ------------------------------------------ the sky, on the wall as on the TV
  const wall = (() => {
    const canvas = $(".sky"), g = canvas.getContext("2d"); let s = null, name = "", running = false, last = 0, W = 0, H = 0, U = 1, up = 0;
    const flick = t => t <= 0 || t >= 1 ? 0 : t < .06 ? t / .06 : t < .16 ? 1 - (t - .06) * 6 : t < .24 ? .4 + (t - .16) * 7 : Math.max(0, 1 - (t - .24) / .7);
    function set(n) {
      const box = canvas.getBoundingClientRect(), k = Math.min(1.5, window.devicePixelRatio || 1); if (!box.width) return; if (n === name && W === Math.round(box.width * k)) return start();
      name = n; W = canvas.width = Math.round(box.width * k); H = canvas.height = Math.round(box.height * k); U = Math.max(W / (Skies.WIDE - Skies.SPARE * 2), H / Skies.TALL); up = ["SNOW", "SUNSET", "SUNRISE"].includes(n) ? H - Skies.TALL * U : 0;
      s = { t: 0, sprites: [], falls: Skies.FALLS[n], strike: { t: 0, at: 1.6 } }; const clouds = {};
      const sheet = (w, h, draw) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w * U)); c.height = Math.max(1, Math.ceil(h * U)); const q = c.getContext("2d"); q.scale(U, U); draw(q); return c; };
      Skies.drawn(n, {
        puff(x, y, z, draw, key, v) { const id = key + z; const c = clouds[id] || (clouds[id] = sheet(160 * z, 116 * z, q => { q.scale(z, z); draw(q); })); s.sprites.push({ c, x: x - 80 * z, y: y - 70 * z, w: 160 * z, h: 116 * z, v }); },
        art(x, y, w, h, key, draw, o = {}) { s.sprites.push({ c: sheet(w, h, draw), x, y, w, h, v: 0, ...o }); }
      });
      s.drops = s.falls ? Skies.field(s.falls.kind, false) : []; draw(); start();
    }
    function step(dt) {
      s.t += dt; const f = s.falls; if (!f || f.kind === "stars") return; const wide = Skies.WIDE - Skies.SPARE * 2;
      for (const d of s.drops) { d.y += d.v * dt; d.x += (f.kind === "rain" ? -f.slant[0] * d.v : Math.sin(s.t * .7 + d.p) * [5, 9, 14][d.near]) * dt; if (d.y > Skies.TALL + 14) { d.y = -50; d.x = Math.random() * (wide + 109) - 20; } if (d.x < -40) d.x += wide + 79; if (d.x > wide + 39) d.x -= wide + 79; }
      if (f.bolts) { s.strike.t += dt; if (s.strike.t > s.strike.at + 1.3) s.strike = { t: 0, at: 5 + Math.random() * 6 }; }
    }
    function draw() {
      const sweep = g.createLinearGradient(0, 0, 0, H), G = Skies.GROUND[name], f = s.falls, S = Skies.SPARE, b = f && f.bolts ? (s.strike.t - s.strike.at) / 1.3 : -1; G.forEach((c, i) => sweep.addColorStop(i / 2, c)); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = sweep; g.fillRect(0, 0, W, H);
      for (const p of s.sprites) {
        let x = p.x + p.v * s.t; if (p.sways) x += Math.sin(s.t * .11) * p.sways; if (p.v) { const span = Skies.WIDE + p.w; x = ((x + p.w) % span + span) % span - p.w; } const y = p.y + (p.floats ? Math.sin(s.t * .5 + p.x) * p.floats : 0);
        g.globalAlpha = p.strikes !== undefined ? .14 + .86 * flick(b * 1.4 - p.strikes * .12) : 1; g.setTransform(1, 0, 0, 1, (x - S + p.w / 2) * U, (y + p.h / 2) * U + up); if (p.turns) g.rotate(s.t * p.turns); else if (p.a) g.rotate(p.a); g.drawImage(p.c, -p.w * U / 2, -p.h * U / 2, p.w * U, p.h * U);
      }
      // The same evening over a pale sky as on the TV, with the lamp off; what falls is in front of it.
      if (!lit && !["RAIN", "STORM", "NIGHT"].includes(name)) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .66; g.fillStyle = "#1c2a4a"; g.fillRect(0, 0, W, H); }
      g.setTransform(U, 0, 0, U, 0, up);
      // Fewer of them where there's something to read.
      const words = narrow.matches ? 0 : W * .37 / U, thin = d => words && d.x < words + 160 ? .16 + .84 * Math.max(0, (d.x - words) / 160) : 1;
      if (f && f.kind === "rain") { g.lineCap = "round"; for (const d of s.drops) { g.globalAlpha = d.a * thin(d); g.strokeStyle = "#93c4f2"; g.lineWidth = d.w * .62; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x + f.slant[0] * d.l, d.y - d.l); g.stroke(); } }
      else if (f) for (const d of s.drops) { g.globalAlpha = f.kind === "stars" ? d.a * (.45 + .55 * Math.sin(s.t * d.beat + d.p) ** 2) : d.a; g.globalAlpha *= thin(d); g.fillStyle = f.kind === "snow" && lit ? "#7fa8d9" : "#fff"; g.beginPath(); g.arc(d.x, d.y, d.w * 1.3, 0, 7); g.fill(); }
      if (b > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .14 * flick(b); g.fillStyle = "#cdd8ff"; g.fillRect(0, 0, W, H); }
      g.globalAlpha = 1;
    }
    function loop(now) { if (!running) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; step(dt); draw(); requestAnimationFrame(loop); }
    function start() { if (running || !s) return; if (still.matches) return draw(); running = true; last = 0; requestAnimationFrame(loop); }
    return { set, stop() { running = false; }, again() { const n = name; name = ""; if (n && here === "weather") set(sky); } };
  })();

  // ---------------------------------------------------------- the TV's part
  const change = o => { if (tv && tv.ready && Object.keys(o).some(k => tv.look[k] !== o[k])) tv.restyle(o); };
  const clear = () => { if (!tv || !tv.ready) return; if (tv.page) tv.page.press("back"); if (tv.over && tv.over.close) tv.over.close(); };
  const pick = (group, on) => $$("[role=radio]", group).forEach(b => { const v = b === on; b.setAttribute("aria-checked", v); b.tabIndex = v ? 0 : -1; });

  const stops = {
    colors: { in() { change({ behind: "art" }); } },
    weather: { in() { room.classList.add("outside"); wall.set(sky); change({ behind: sky }); }, out() { room.classList.remove("outside"); setTimeout(() => here !== "weather" && wall.stop(), 900); } },
    looks: { in() { change({ behind: "art" }); if (!touched && tv && tv.ready && tv.at.r === 1) tv.go(1, 4, 1); } },
    menus: { in() { change({ behind: "art" }); if (tv && tv.ready) setTimeout(() => { if (here === "menus" && !tv.over && !tv.page) hold("ok"); }, 650); }, out() { $$("[data-hold]").forEach(b => b.classList.remove("on")); } },
    night: { in() { room.classList.add("asleep"); if (tv && tv.ready) { change({ behind: "NIGHT" }); setTimeout(() => { if (here === "night" && !tv.page) tv.saver(); }, 420); } }, out() { room.classList.remove("asleep"); } }
  };
  function go(id) {
    if (id === here) return; const was = stops[here]; here = id; room.dataset.stop = id; clear(); if (was.out) was.out(); if (id !== "colors") roam(false); if (tv && tv.ready && tv.at.r !== 1) tv.go(1, 0);
    $$(".stop").forEach(s => s.classList.toggle("on", s.id === id)); stops[id].in(); light(); repaint();
  }

  /** Hold OK: the menu of whatever the remote is on. Hold Home: Control Center. */
  function hold(what) {
    if (!tv || !tv.ready) return; const show = () => { if (what === "ok") { if (tv.here().kind === "pill" || tv.scroll.to > 0) tv.go(1, 0); tv.menu(tv.here()); } else tv.control(); $$("[data-hold]").forEach(b => b.classList.toggle("on", b.dataset.hold === what)); };
    if (tv.page) tv.page.press("back"); if (tv.over && tv.over.close) tv.over.close(show); else show();
  }

  // --------------------------------------------------------------- the lamp
  function light(on = lit, byTv = false) {
    lit = on; const now = lit && here !== "night"; room.classList.toggle("lit", now); $(".lamp").setAttribute("aria-pressed", now); if (!byTv) change({ mode: now ? "light" : "dark" });
    const words = $("[data-lamp]"); if (words) { words.textContent = lit ? "Turn off the lamp" : "Turn on the lamp"; } if (here === "weather") repaint();
  }
  $(".lamp").addEventListener("click", () => { hands(); if (here === "night") return; light(!lit); repaint(); sound("tap"); });
  $("[data-lamp]").addEventListener("click", () => { light(!lit); repaint(); });

  // -------------------------------------------------------------- the sounds
  let kind = "", ear = null; const heard = {};
  function sound(name) {
    if (!kind) return; const id = kind + "_" + name; ear = ear || new (window.AudioContext || window.webkitAudioContext)(); if (ear.state === "suspended") ear.resume();
    const play = b => { const s = ear.createBufferSource(), v = ear.createGain(); s.buffer = b; v.gain.value = .8; s.connect(v).connect(ear.destination); s.start(); };
    if (heard[id]) return heard[id].then(play); heard[id] = fetch(`${BASE}sounds/${id}.mp3`).then(r => r.arrayBuffer()).then(b => ear.decodeAudioData(b)); heard[id].then(play).catch(() => {});
  }
  const BASE = new URL(".", document.currentScript.src).href;

  // -------------------------------------------------------------- the remote
  const eyes = $(".cat .look");
  function glance(x, y) { if (eyes) eyes.style.transform = `translate(${x}px, ${y}px)`; }
  /** Someone's using it: it stops looking round by itself. */
  function hands() { touched = true; roam(false); }
  function press(n) {
    if (!tv) return; hands(); const before = tv.here(); tv.press(n);
    if (tv.DIRS[n]) { const [dx, dy] = tv.DIRS[n]; glance(dx * 3, dy * 2.4); setTimeout(() => glance(0, 0), 700); }
    sound(tv.DIRS[n] ? (tv.over || tv.page || tv.here() !== before ? "move" : "edge") : n === "ok" ? (tv.here().kind === "pill" ? "open" : "launch") : n === "hold" || n === "control" ? "open" : "back");
  }
  for (const b of $$("[data-press]")) {
    const n = b.dataset.press; let timer = null, again = null, long = false;
    const stop = () => { clearTimeout(timer); clearInterval(again); timer = again = null; b.classList.remove("on"); };
    b.addEventListener("contextmenu", e => e.preventDefault());
    b.addEventListener("pointerdown", e => {
      if (e.button) return; e.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(e.pointerId); b.classList.add("on"); if (navigator.vibrate) navigator.vibrate(8); long = false;
      if (n === "ok" || n === "home") { timer = setTimeout(() => { long = true; press(n === "ok" ? "hold" : "control"); }, 430); return; }
      press(n); if (tv && tv.DIRS[n]) timer = setTimeout(() => { again = setInterval(() => press(n), 125); }, 380);
    });
    b.addEventListener("pointerup", () => { const held = long; stop(); if ((n === "ok" || n === "home") && !held) press(n); });
    b.addEventListener("pointercancel", stop);
    b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) press(n); } });
  }

  // ---------------------------------------------------------- the TV itself
  const screen = document.getElementById("tv");
  if (tv) {
    const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Backspace: "back", h: "home", H: "home", c: "control", C: "control" };
    let held = null, long = false, last = 0;
    // Its keys are the page's own until the TV has been clicked, or tabbed to.
    screen.addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") { e.preventDefault(); if (tv.over || tv.page) press("back"); else screen.blur(); return; }
      if (e.key === "Enter") { e.preventDefault(); if (e.repeat || held) return; long = false; held = setTimeout(() => { long = true; press("hold"); }, 430); return; }
      const k = KEYS[e.key]; if (!k) return; e.preventDefault(); if (e.repeat && (!tv.DIRS[k] || performance.now() - last < 105)) return; last = performance.now(); press(k);
    });
    screen.addEventListener("keyup", e => { if (e.key !== "Enter" || !held) return; clearTimeout(held); held = null; if (!long) press("ok"); });
    // A mouse, which no TV has: what it's over is what the remote is on.
    const under = e => {
      const b = screen.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 960, y = (e.clientY - b.top) / b.height * 540;
      for (let r = 0; r < tv.rows.length; r++) { const row = tv.rows[r], y0 = row.y - tv.scroll.v * (r ? 1 : .55); if (y < y0 - 4 || y > y0 + row.h + 4 || (!r && tv.scroll.v > 60)) continue; const i = row.items.findIndex(it => x > tv.X(it) - 3 && x < tv.X(it) + it.w + 3); if (i >= 0) return { r, i }; }
      return null;
    };
    screen.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse" || tv.over || tv.page || Math.abs(tv.scroll.to - tv.scroll.v) > 2) return; const at = under(e); if (!at || (at.r === tv.at.r && at.i === tv.at.i) || (at.r > 1 && tv.scroll.to === 0)) return;
      const y = tv.scroll.to; hands(); tv.go(at.r, at.i, at.r === tv.at.r ? Math.sign(at.i - tv.at.i) : 0); if (at.r > 1) tv.scroll.to = y; sound("move");
    });
    screen.addEventListener("click", e => {
      hands(); if (tv.page) return press("back"); if (tv.over) return tv.over.id === "carry" ? press("ok") : press("back"); const at = under(e); if (!at) return;
      if (at.r !== tv.at.r || at.i !== tv.at.i) { tv.go(at.r, at.i); return sound("move"); } press("ok");
    });
  }

  // On a phone the remote lies under the TV, and goes along with the page. Before it gets to the shelf it's put away: it stays where it is, and gets smaller and fainter.
  const shelf = $(".stage");
  function away() {
    if (!narrow.matches || !near || !near.firstChild) return; const over = Math.max(0, shelf.getBoundingClientRect().bottom + 22 - near.getBoundingClientRect().top), k = Math.min(1, over / 120), r = near.firstChild.style;
    r.transform = over ? `translateY(${Math.min(over, 120)}px) scale(${1 - k * .22})` : ""; r.opacity = 1 - k * k; r.visibility = k < 1 ? "" : "hidden";
  }
  addEventListener("scroll", away, { passive: true });

  // Until someone touches it, it goes along the dock by itself, a show at a time.
  let walk = 0;
  function roam(on) { clearInterval(walk); walk = 0; if (on && tv && !touched && !still.matches) walk = setInterval(() => { if (document.hidden || here !== "colors" || tv.over || tv.page) return; if (tv.at.r !== 1) return tv.go(1, 0); const n = tv.rows[1].items.length, i = (tv.at.i + 1) % n; tv.go(1, i, i ? 1 : -1); glance(i ? 2.4 : -2.4, 2); setTimeout(() => glance(0, 0), 900); }, 3600); }

  // --------------------------------------------------------------- the words
  for (const group of $$("[role=radiogroup]")) {
    const all = $$("[role=radio]", group); pick(group, all.find(b => b.getAttribute("aria-checked") === "true") || all[0]);
    group.addEventListener("keydown", e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = all[(all.indexOf(document.activeElement) + d + all.length) % all.length]; b.focus(); b.click(); });
    group.addEventListener("click", e => {
      const b = e.target.closest("[role=radio]"); if (!b) return; pick(group, b);
      if (b.dataset.sky) { sky = b.dataset.sky; wall.set(sky); change({ behind: sky }); repaint(); }
      if (b.dataset.look) { clear(); change({ style: b.dataset.look }); }
      if (b.dataset.sound !== undefined) { kind = b.dataset.sound; sound("tap"); }
    });
  }
  $$("[data-hold]").forEach(b => b.addEventListener("click", () => hold(b.dataset.hold)));
  $$("pre").forEach(p => {
    const b = document.createElement("button"); b.type = "button"; b.className = "copy"; b.innerHTML = '<svg aria-hidden="true"><use href="#i-copy"/></svg><span>Copy</span>';
    b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(p.innerText.trim()); b.lastChild.textContent = "Copied"; } catch { getSelection().selectAllChildren(p); b.lastChild.textContent = "Selected"; } setTimeout(() => b.lastChild.textContent = "Copy", 1800); }); p.after(b);
  });

  // ---------------------------------------------------------------- starting
  $(".stop").classList.add("on");
  const line = new IntersectionObserver(all => { for (const e of all) if (e.isIntersecting) go(e.target.id); }, { rootMargin: narrow.matches ? "-62% 0px -37% 0px" : "-55% 0px -44% 0px" });
  $$(".stop").forEach(s => line.observe(s));
  if (!tv) return;
  tv.look.mode = "dark";
  tv.onShow = s => {
    shown = s;
    // Light or dark picked on the TV itself: the lamp goes along.
    if (here !== "night") { const h = new Date().getHours(), on = tv.look.mode === "light" || (tv.look.mode === "auto" && h >= 7 && h < 18); if (on !== lit) light(on, true); }
    repaint();
  };
  addEventListener("resize", () => { tv.fit(); tv.wake(); wall.again(); });
  // Nothing's drawn for a TV that has scrolled away.
  new IntersectionObserver(([e]) => { tv.rest(!e.isIntersecting); if (!e.isIntersecting) wall.stop(); else if (here === "weather") wall.set(sky); }).observe($(".stage"));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tv.wake(); });
  tv.start().then(() => { const now = here; if (now !== "colors") { here = "colors"; go(now); } else roam(true); window.ROOM = { go, tv }; });
})();
