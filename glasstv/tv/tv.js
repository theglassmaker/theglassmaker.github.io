// GlassTV's home screen, as a page to try out. It's all drawn by gl.js in dp, on a
// 960 by 540 screen, the way the app would draw it.
const TV = (() => {
  "use strict";
  const HERE = new URL(".", document.currentScript.src).href;
  const { hex, css, mix, page: pageTones, tone, lch, accent } = Tone;
  const asked = new URLSearchParams(location.search), FILM = asked.has("film");
  const canvas = document.getElementById("tv"), R = Renderer(canvas), W = 960, H = 540;
  if (!R) { document.documentElement.classList.add("no-gl"); return null; }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

  // ------------------------------------------------------------------ motion
  class Spring {
    constructor(v, k, damping) { this.v = this.to = v; this.s = 0; this.k = k; this.c = 2 * damping * Math.sqrt(k); }
    step(dt) { this.s += (this.k * (this.to - this.v) - this.c * this.s) * dt; this.v += this.s * dt; }
    jump(v) { this.v = this.to = v; this.s = 0; }
    rest() { if (Math.abs(this.to - this.v) < .002 && Math.abs(this.s) < .02) { this.v = this.to; this.s = 0; return true; } return false; }
  }
  const springs = new Set(), spring = (v, k, d) => { const s = new Spring(v, k, d); springs.add(s); return s; };
  // What the remote lands on comes up quickly, and just past, and settles.
  const lift = () => spring(0, 420, .60);

  // ------------------------------------------------------------------- looks
  const look = { style: "material", mode: "dark", glass: "frosted", behind: "art", real: false, previews: true, rows: { watching: true, listening: true } };
  for (const k of ["style", "mode", "glass", "behind"]) if (asked.get(k)) look[k] = asked.get(k);
  if (asked.has("real")) look.real = true;
  const night = () => { const h = new Date().getHours(); return h < 7 || h >= 18; };
  /** Live: what it's like outside. This page can't look, so it goes by the clock. */
  const skyNow = () => { if (FILM) return "NIGHT"; const h = new Date().getHours(); return h < 5 || h >= 20 ? "NIGHT" : h < 8 ? "SUNRISE" : h < 17 ? "CLEAR" : "SUNSET"; };
  const behind = () => look.behind === "LIVE" ? skyNow() : look.behind;
  const dark = () => !!BEHIND[behind()].dusk || (look.mode === "auto" ? FILM || night() : look.mode === "dark");
  const liquid = () => look.glass === "liquid";

  // --------------------------------------------------------- what's on screen
  const X0 = 54, WIDE = 852, TILE = { w: 126, h: 71, r: 14 }, CARD = { w: 159.2, h: 112, r: 18 }, COVER = { w: 104, h: 104, r: 18 };
  const GROW = { tile: 1.17, card: 1.09, cover: 1.10 };
  const dockGap = (WIDE - 20 - 6 * TILE.w) / 5, gridGap = (WIDE - 6 * TILE.w) / 5;
  let rows = [], at = { r: 1, i: 0 };
  const make = {
    tile: id => ({ kind: "tile", id, app: APPS[id], w: TILE.w }), card: s => ({ kind: "card", show: s, w: CARD.w }), cover: s => ({ kind: "cover", show: s, w: COVER.w }), pill: (id, w = 36) => ({ kind: "pill", id, w })
  };
  const kept = new Map(), keep = (key, f) => { if (!kept.has(key)) { const it = f(); it.f = lift(); it.slide = spring(0, 260, .82); kept.set(key, it); } return kept.get(key); };
  const dockIds = [...DOCK], restIds = [...REST], watching = [...WATCHING], listening = [...LISTENING];
  const rowKept = {}, rowOf = (id, o) => Object.assign(rowKept[id] || (rowKept[id] = { id, sx: spring(0, 170, 1) }), o);
  /** Sets the rows out again: what's in them, and how far down each is. */
  function lay() {
    rows = [rowOf("status", { y: 22, h: 36, items: ["now", "time", "spark", "search", "control"].map(id => keep("p" + id, () => make.pill(id))) }),
      rowOf("dock", { y: 190, h: TILE.h, bar: true, items: dockIds.map(id => keep(id, () => make.tile(id))) })];
    let y = 340; const next = (id, h, title, items, after, o = {}) => { rows.push(rowOf(id, { y, h, title, items, ...o })); y += h + after; };
    if (look.rows.watching && watching.length) next("watching", CARD.h, "Continue Watching", watching.map(s => keep("w" + s.title, () => make.card(s))), 56, { runs: 14 });
    if (look.rows.listening && listening.length) next("listening", COVER.h, "Continue Listening", listening.map(s => keep("l" + s.title, () => make.cover(s))), 94, { runs: 20.67 });
    for (let r = 0; r * 6 < restIds.length; r++) next("all" + r, TILE.h, r ? null : "All Apps", restIds.slice(r * 6, r * 6 + 6).map(id => keep(id, () => make.tile(id))), 40, { grid: r + 1 });
    for (const r of rows) r.items.forEach((it, i) => { it.row = r; it.i = i; if (r.id !== "status") it.x = X0 + (r.bar ? 10 + i * (TILE.w + dockGap) : r.grid ? i * (TILE.w + gridGap) : i * (it.w + r.runs)); });
    layStatus();
  }
  function layStatus() {
    const [now, time, spark, search, control] = rows[0].items; let x = X0 + WIDE;
    for (const it of [control, search, spark]) { x -= 36; it.x = x; x -= 8; }
    now.x = X0; now.w = 36 + 8 + measure(NOW.title, "bold", 13) + 16; const w = BEHIND[SKYISH()];
    time.w = 14 + 20 + 7 + measure(w.now, "bold", 13.5) + 13 + measure(DATE(), "mid", 13.5) + 13 + measure(CLOCK(), "bold", 16) + 16; time.x = x - time.w;
  }
  const SKYISH = () => BEHIND[behind()].sky ? behind() : skyNow();
  const DATE = () => FILM ? "Wed, Dec 23" : new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const CLOCK = () => FILM ? "9:41" : new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/ [AP]M/, "");
  const here = () => rows[at.r].items[at.i], X = it => it.x + it.slide.v - it.row.sx.v, scroll = spring(0, 190, 1);

  // --------------------------------------------------------- pictures, words
  const tex = {}, waiting = {};
  /** The realistic skies are a big file of their own, asked for the first time one is wanted. */
  let skies = null;
  const pack = () => skies || (skies = new Promise((done, no) => { const j = document.createElement("script"); j.src = HERE + "weather.js"; j.onload = done; j.onerror = () => no(new Error("weather")); document.head.append(j); }));
  const load = name => waiting[name] || (waiting[name] = new Promise((done, no) => {
    const im = new Image(), had = () => (window.PACK || {})[name]; im.onload = () => done(im); im.onerror = () => no(new Error(name));
    if (!had() && name.startsWith("wx/")) pack().then(() => im.src = had(), no); else im.src = had() || `${HERE}art/${name}.webp`;
  }).then(im => { waiting[name].img = im; tex[name] = R.texture(im); fresh = true; wake(); return im; }));
  function sprite(w, h, draw, k = 1) {
    const s = R.S * k, c = document.createElement("canvas"); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s);
    const g = c.getContext("2d"); g.scale(s, s); draw(g, w, h); return { tex: R.texture(c), w: c.width / s, h: c.height / s };
  }
  const KO = ', "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  const FACES = {
    material: { title: ['700 {}px "GT Display"', 1], bold: ['600 {}px "GT Text"', 1], mid: ['500 {}px "GT Text"', 1], head: ['600 {}px "GT Text"', 1] },
    sea: { title: ['400 {}px "GT Serif"', 1.1], bold: ['600 {}px "GT Fig"', 1], mid: ['400 {}px "GT Fig"', 1], head: ['400 {}px "GT Serif"', 1.12] }
  };
  const face = n => (FACES[look.style] || FACES.material)[n], font = (n, size) => face(n)[0].replace("{}", size * face(n)[1]) + KO;
  const ruler = document.createElement("canvas").getContext("2d");
  const measure = (t, n, size, space = 0) => { ruler.font = font(n, size); ruler.letterSpacing = space + "px"; return ruler.measureText(t).width; };
  const cut = (t, n, size, most) => { if (measure(t, n, size) <= most) return t; while (t.length > 1 && measure(t + "…", n, size) > most) t = t.slice(0, -1); return t.trimEnd() + "…"; };
  let said = new Map();
  /** Words, white, to be written in any ink. */
  function words(t, n, size, space = 0) {
    const key = look.style + n + size + "/" + t; let s = said.get(key);
    if (!s) { const w = Math.ceil(measure(t, n, size, space)) + 6, h = Math.ceil(size * 1.7), base = size * 1.24; s = sprite(w, h, g => { g.font = font(n, size); g.letterSpacing = space + "px"; g.fillStyle = "#fff"; g.fillText(t, 3, base); }); s.base = base; s.wide = w - 6; if (said.size > 500) { for (const q of said.values()) R.drop(q.tex); said.clear(); } said.set(key, s); }
    return s;
  }
  const snap = v => Math.round(v * R.S) / R.S;
  function say(t, n, size, x, y, ink, o = {}) {
    if (o.alpha !== undefined && o.alpha <= .003) return 0;
    const s = words(t, n, size, o.space || 0), left = o.align === "center" ? x - s.wide / 2 : o.align === "right" ? x - s.wide : x;
    R.pic(s.tex, snap(left - 3), snap(y - s.base), s.w, s.h, { ink, alpha: o.alpha }); return s.wide;
  }
  const marks = {};
  function mark(name, size, x, y, ink, alpha = 1) {
    const d = GLYPHS[name]; if (!d || alpha <= .003) return; const key = name + size;
    const s = marks[key] || (marks[key] = sprite(size, size, g => { g.scale(size / d.box, size / d.box); if (d.y) g.translate(0, d.y); g.fillStyle = g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round"; for (const p of d.paths) { const q = new Path2D(p.d); if (p.w) { g.lineWidth = p.w; g.stroke(q); } else g.fill(q); } }));
    R.pic(s.tex, snap(x - size / 2), snap(y - size / 2), s.w, s.h, { ink, alpha });
  }

  // ------------------------------------------------------------------ colors
  const KEYS = ["wash", "ground", "spot", "bar", "barInk", "lit", "litInk", "ink", "quiet", "container", "onContainer", "primary", "onPrimary", "card"];
  const PAPER = hex("#F4F5F0"), TIDE = hex("#0E1716");
  function pigment(c, d) { // Sea Glass's own: pastel on paper, deep and lit from its edges at night (SeaGlass.kt)
    const [own, h] = lch(hex(c)); return d ? { body: tone(h, Math.min(own * .7, 26), 41), edge: tone(h, Math.min(own * .7, 28), 74), ink: tone(h, 9, 92) } : { body: tone(h, Math.min(own * .6, 20), 85), edge: tone(h, Math.min(own * .5, 14), 94), ink: tone(h, 30, 31) };
  }
  function tonesFor(s) {
    const d = dark(), t = pageTones(s.accent, s.foot, d);
    if (look.style === "sea") {
      const p = pigment(s.foot, d), q = pigment(s.accent, d), fog = d ? hex("#33403D") : hex("#E6E6DE"), ink = d ? hex("#E8EEEA") : hex("#233C37");
      return { wash: mix(d ? TIDE : PAPER, p.body, d ? .55 : .85), ground: mix(d ? TIDE : PAPER, p.body, d ? .16 : .22), spot: mix(d ? TIDE : PAPER, q.body, d ? .30 : .42), bar: mix(fog, p.body, .45), barInk: ink, lit: d ? hex("#DCE8E2") : hex("#FFFFFF"), litInk: hex("#1D332E"), ink, quiet: d ? hex("#A3B1AA") : hex("#5F6C65"), container: mix(fog, p.body, .5), onContainer: ink, primary: d ? q.edge : q.ink, onPrimary: d ? hex("#10201c") : [1, 1, 1], card: d ? hex("#16211F") : hex("#FBFAF5"), hue: t.hue };
    }
    if (look.style === "original") {
      const [fo, ph] = lch(hex(s.foot)), c = Math.min(fo, 34);
      return { ...t, wash: tone(ph, Math.min(c * 1.2, 34), d ? 26 : 80), ground: tone(ph, Math.min(c, 20), d ? 10 : 93), spot: tone(ph, Math.min(c, 24), d ? 16 : 87), bar: tone(ph, Math.min(c, 24), d ? 24 : 99), barInk: t.ink, lit: t.primary, litInk: t.onPrimary };
    }
    return { ...t, spot: t.low, lit: t.drop, litInk: t.dropInk };
  }
  let shown = null, from = null, to = null, turning = 1;
  const homeOf = it => { const b = BEHIND[behind()]; if (b.accent) return b; if (it.show) return SHOWS[it.show.art]; if (it.app) return it.app.art && it.row.bar ? SHOWS[it.app.art] : { accent: it.app.color, foot: it.app.color }; return null; };
  function become(s, now) {
    to = tonesFor(s); if (TV.onShow) TV.onShow(s, now); if (!shown || now) { shown = { ...to }; from = { ...to }; turning = 1; } else if (KEYS.some(n => to[n].some((v, i) => Math.abs(v - (turning < 1 ? from : shown)[n][i]) > .002)) || turning < 1) { from = { ...shown }; turning = 0; }
  }
  /** A show's plate: the color its picture ends in, with some of its accent. */
  const plate = it => { const s = it.show ? SHOWS[it.show.art] : { accent: it.app.color, foot: it.app.color }, [c, h] = lch(mix(hex(s.foot), hex(s.accent), .22)); return [Math.min(accent(c), dark() ? 18 : 19), h]; };
  const glowOf = it => { const [c, h] = lch(hex(it.show ? SHOWS[it.show.art].accent : it.app.color)); return tone(h, Math.min(accent(c), dark() ? 34 : 40), dark() ? 70 : 52); };

  // -------------------------------------------------- the picture, the words
  const PICTURE = [252, -54, 708, 398.25];
  let art = null, was = null, waitArt = null, shelf = null, before = null;
  function picture(name, dir = 0) { if (art && art.name === name) return; if (art && art.k > .35) was = art; art = name ? { name, k: 0, pan: dir * 26 } : null; if (name) load(name); }
  function tell(app, dir = 0) { if (shelf && shelf.app === app) return; if (shelf) before = { ...shelf, out: shelf.k }; shelf = { app, k: 0, dir, wait: before ? .07 : 0 }; }

  // ----------------------------------------------------------------- the sky
  let sky = null; // {name, real, sprites, drops, t}
  function skyOf(name, real) {
    const s = { name, real, sprites: [], drops: [], t: 0, strike: { at: 2.2, t: 9, i: 0 } }, U = H / Skies.TALL, clouds = {};
    const add = {
      puff(x, y, k, draw, key, v) { if (!clouds[key] || clouds[key].k < k) clouds[key] = { k, draw }; s.sprites.push({ key, x: x - 80 * k, y: y - 70 * k, w: 160 * k, h: 116 * k, v, a: 1 }); },
      art(x, y, w, h, key, draw, o = {}) { s.sprites.push({ t: sprite(w * U, h * U, g => { g.scale(U, U); draw(g); }), x, y, w, h, v: 0, a: 1, ...o }); }
    };
    if (real) for (const p of Skies.REAL[name]) {
      if (p[0] === "BOLT") { [0, 1, 2].forEach(i => load("wx/wx_bolt" + i)); s.sprites.push({ bolt: true, a: 0 }); continue; }
      const [res, x, y, w, tall, a = 1, flip = 0, v = 0, sways = 0, lit] = p; load("wx/wx_" + res); s.sprites.push({ res: "wx/wx_" + res, x, y, w, h: w * tall, a, flip, v, sways, lit });
    } else { Skies.drawn(name, add); for (const p of s.sprites) if (p.key) { const c = clouds[p.key]; c.t = c.t || sprite(160 * c.k * U, 116 * c.k * U, g => { g.scale(c.k * U, c.k * U); c.draw(g); }); p.t = c.t; } }
    const f = Skies.FALLS[name]; if (f && !(f.kind === "stars" && !real)) { s.falls = f; s.drops = Skies.field(f.kind, real); }
    return s;
  }
  // A flash: twice, and the light goes out of the cloud after it.
  const flicker = (t, keys) => { if (t <= 0 || t >= 1) return 0; const p = 1 - (1 - t) ** 1.7; let i = 0; while (i + 3 < keys.length && p > keys[i + 2]) i += 2; return keys[i + 1] + (keys[i + 3] - keys[i + 1]) * clamp((p - keys[i]) / (keys[i + 2] - keys[i])); };
  function stepSky(dt) {
    sky.t += dt; const f = sky.falls, wide = Skies.WIDE - Skies.SPARE * 2; if (!f) return;
    if (f.kind !== "stars") for (const d of sky.drops) {
      d.y += d.v * dt; d.x += (f.kind === "rain" ? -f.slant[+sky.real] * d.v : Math.sin(sky.t * .7 + d.p) * [5, 9, 14][d.near]) * dt;
      if (d.y > Skies.TALL + 14) { d.y = -50; d.x = Math.random() * (wide + 109) - 20; } if (d.x < -40) d.x += wide + 79; if (d.x > wide + 39) d.x -= wide + 79;
    }
    if (f.bolts) { const s = sky.strike; s.t += dt; if (s.t > s.at + 1.3) { s.t = 0; s.at = 6 + Math.random() * 6; s.i = Math.random() * 3 | 0; s.x = 260 + Math.random() * 1000; s.flip = Math.random() < .5; } }
  }
  function paintSky() {
    const U = H / Skies.TALL, S = Skies.SPARE, f = sky.falls, b = f && f.bolts ? (sky.strike.t - sky.strike.at) / 1.3 : -1, flash = flicker(b * 1300 / 760, [0, 0, .05, 1, .16, .35, .24, 1, .42, .7, 1, 0]);
    R.into(R.frames.sky); R.ramp(Skies.GROUND[sky.name].map(hex));
    for (const p of sky.sprites) {
      if (p.bolt) { const t = tex["wx/wx_bolt" + (sky.strike.i || 0)], w = 210; if (t && flash > 0) R.pic(t, ((sky.strike.x || 900) - S) * U, 70 * U, w * U, w * 2.1 * U, { alpha: flash, part: sky.strike.flip ? [1, 0, -1, 1] : null }); continue; }
      const t = p.res ? tex[p.res] : p.t && p.t.tex; if (!t) continue;
      let x = p.x + p.v * sky.t; const y = p.y + (p.floats ? Math.sin(sky.t * .5 + p.x) * p.floats : 0); if (p.sways) x += Math.sin(sky.t * .11) * p.sways;
      if (p.v) { const span = Skies.WIDE + p.w; x = ((x + p.w) % span + span) % span - p.w; }
      let a = p.a; if (p.lit) a *= .15 + .85 * flicker(b, [0, 0, .05, .95, .15, .3, .22, 1, 1, 0]); if (p.lit && b <= 0) a = 0; if (p.strikes !== undefined) a = .16 + .84 * flicker(b * 1.4 - p.strikes * .12, [0, 0, .05, 1, .16, .35, .24, 1, .5, .8, 1, 0]);
      R.pic(t, (x - S) * U, y * U, p.w * U, p.h * U, { alpha: a, part: p.flip ? [1, 0, -1, 1] : null, spin: p.turns ? sky.t * p.turns : p.a_ });
    }
    if (f) {
      const list = f.kind === "rain" ? sky.drops.map(d => ({ x: d.x, y: d.y, l: d.l, w: d.w * (sky.real ? 1 : .62), a: d.a, lean: f.slant[+sky.real] })) : sky.drops.map(d => ({ x: d.x, y: d.y, l: 0, w: d.w * (f.kind === "stars" ? 1.6 : 1.3), a: f.kind === "stars" ? d.a * (.45 + .55 * Math.sin(sky.t * d.beat + d.p) ** 2) : d.a, round: true }));
      R.rain(list, { unit: U, top: f.kind === "rain" ? (sky.real ? [.81, .89, 1, .06] : [.5, .69, .88, 1]) : sky.name === "SNOW" && !sky.real ? [.5, .66, .85, .9] : [1, 1, 1, 1], foot: f.kind === "rain" ? (sky.real ? [.95, .98, 1, 1] : [.65, .82, 1, 1]) : sky.name === "SNOW" && !sky.real ? [.5, .66, .85, .9] : [1, 1, 1, 1] });
      if (b > 0) R.veil([.8, .85, 1], flicker(b * 1300 / 1100, [0, 0, .05, .16, .15, .04, .22, .12, 1, 0]));
    }
  }
  const stillName = () => { const b = behind(); return b === "art" || BEHIND[b].sky ? null : "s_" + b + (dark() ? "" : "_L"); };

  // ----------------------------------------------------------------- drawing
  const made = {};
  function card(it) {
    const s = it.show, key = s.art + dark() + look.style; it.made = it.made || {}; if (it.made[key]) return it.made[key];
    const im = waiting[s.art] && waiting[s.art].img; if (!im) { load(s.art).then(wake); return null; }
    const d = dark(), show = SHOWS[s.art], [own, hue] = plate(it), sea = look.style === "sea", ground = sea ? mix(d ? hex("#16211F") : hex("#FBFAF5"), pigment(show.foot, d).body, d ? .5 : .55) : tone(hue, own, d ? 21 : 86), ink = d ? tone(hue, 6, 95) : tone(hue, 14, 14), a = pageTones(show.accent, show.foot, d).primary;
    return it.made[key] = sprite(CARD.w, CARD.h, (g, w, h) => {
      g.fillStyle = css(ground); g.fillRect(0, 0, w + 4, h + 4);
      const ih = 96, iw = ih * im.width / im.height, ix = clamp(w / 2 - iw * show.at, w + 2 - iw, 0); g.imageSmoothingQuality = "high"; g.drawImage(im, ix, -4, iw, ih);
      const melt = g.createLinearGradient(0, 30, 0, 78); for (let i = 0; i <= 8; i++) { const v = i / 8; melt.addColorStop(v, css(ground, v * v * (3 - 2 * v))); } g.fillStyle = melt; g.fillRect(0, 30, w + 4, h - 26);
      g.fillStyle = css(ink); g.font = font("bold", 13); g.fillText(cut(s.title, "bold", 13, w - 24), 12, 82); g.fillStyle = css(ink, .76); g.font = font("mid", 10.5); g.fillText(cut(s.line, "mid", 10.5, w - 24), 12, 95.5);
      const bar = (c, x) => { g.strokeStyle = c; g.beginPath(); g.moveTo(13.5, 103.8); g.lineTo(x, 103.8); g.stroke(); }; g.lineCap = "round"; g.lineWidth = 3; bar(css(ink, .2), w - 13.5); bar(css(a), 13.5 + (w - 27) * s.done);
    }, GROW.card);
  }
  // How far out the seven-sided cookie's edge is, [a] round from the top.
  function edge7(a) { const lobe = Math.PI * 2 / 7, t = Math.abs(a - lobe * Math.floor(a / lobe + .5)), R0 = .39777; if (t <= .3076) { const h = .60223 * Math.sin(t); return .60223 * Math.cos(t) + Math.sqrt(Math.max(0, R0 * R0 - h * h)); } const f = lobe / 2 - t, h = 1.29396 * Math.sin(f); return 1.29396 * Math.cos(f) - Math.sqrt(Math.max(0, R0 * R0 - h * h)); }
  function ring(show, size, line, key) { // round the cover that's playing: how far along it is
    const id = key + dark() + look.style; if (made[id]) return made[id]; const t = pageTones(SHOWS[show.art].accent, SHOWS[show.art].foot, dark()), big = size / 2 - line / 2;
    return made[id] = sprite(size, size, (g, w) => { const path = b => { g.beginPath(); for (let i = 0; i <= 200; i++) { const v = b * i / 200, r = big * edge7(v); g[i ? "lineTo" : "moveTo"](w / 2 + r * Math.sin(v), w / 2 - r * Math.cos(v)); } }; g.lineCap = "round"; g.lineWidth = line; g.strokeStyle = css(t.ink, .2); path(Math.PI * 2); g.stroke(); g.strokeStyle = css(t.primary); path(Math.PI * 2 * show.done); g.stroke(); }, 1.1);
  }
  const GLOW = () => dark() ? .19 : .17;
  function drawTile(it, y0) {
    const f = it.f.v, s = 1 + (GROW.tile - 1) * f + (it.held || 0), w = TILE.w * s, h = TILE.h * s, cx = X(it) + it.w / 2, cy = it.row.y + TILE.h / 2 - 2 * f - y0, r = TILE.r * s;
    if (f > .01) R.glow(cx - w / 2, cy - h / 2, w, h, r, glowOf(it), GLOW() * clamp(f), 24);
    if (tex["t_" + it.id]) R.pic(tex["t_" + it.id], cx - w / 2, cy - h / 2, w, h, { round: r });
    if (!it.row.bar) say(it.app.name, "bold", 13, cx, cy + h / 2 + 18, shown.ink, { align: "center", alpha: smooth(.4, .95, f) });
  }
  function drawCard(it, y0) {
    const f = it.f.v, s = 1 + (GROW.card - 1) * f, w = CARD.w * s, h = CARD.h * s, cx = X(it) + it.w / 2, cy = it.row.y + CARD.h / 2 - y0; if (cx + w < -20 || cx - w > W + 20) return;
    if (f > .01) R.glow(cx - w / 2, cy - h / 2, w, h, CARD.r * s, glowOf(it), GLOW() * clamp(f), 26);
    const m = card(it); if (m) R.pic(m.tex, cx - w / 2, cy - h / 2, w, h, { round: CARD.r * s, part: [0, 0, CARD.w / m.w, CARD.h / m.h] });
  }
  function drawCover(it, y0) {
    const f = it.f.v, s = 1 + (GROW.cover - 1) * f, w = COVER.w * s, cx = X(it) + COVER.w / 2, cy = it.row.y + COVER.h / 2 - 2 * f - y0, t = tex["c_" + it.show.art], down = 4 * f; if (cx + w < -20 || cx - w > W + 20) return;
    if (f > .01) R.glow(cx - w / 2 + (it.show.playing ? 8 : 0), cy - w / 2 + (it.show.playing ? 8 : 0), w - (it.show.playing ? 16 : 0), w - (it.show.playing ? 16 : 0), it.show.playing ? w / 2 : COVER.r * s, glowOf(it), GLOW() * clamp(f), 24);
    if (t && it.show.playing) { const b = w - 15 * s; R.pic(t, cx - b / 2, cy - b / 2, b, b, { round: b / 2, cookie: 1, turn: 0 }); R.pic(ring(it.show, COVER.w, 4, "ring").tex, cx - w / 2, cy - w / 2, w, w); } else if (t) R.pic(t, cx - w / 2, cy - w / 2, w, w, { round: COVER.r * s });
    say(cut(it.show.title, "bold", 12.5, COVER.w + 8), "bold", 12.5, cx, it.row.y + COVER.h + 20 + down - y0, shown.ink, { align: "center" }); say(it.show.line, "mid", 11, cx, it.row.y + COVER.h + 35 + down - y0, shown.quiet, { align: "center" });
  }
  const pillAway = () => clamp(1 - scroll.v / 90);
  function drawPill(it) {
    const away = pillAway(), f = clamp(it.f.v), g = 2.5 * it.f.v, y = it.row.y - scroll.v * .55, ink = mix(shown.onContainer, shown.litInk, f), cy = y + 18; if (away <= 0) return;
    if (f > .01) { R.glow(it.x - g, y - g, it.w + g * 2, 36 + g * 2, 18 + g, shown.lit, (dark() ? .11 : .10) * f * away, 20); R.piece(it.x - g, y - g, it.w + g * 2, 36 + g * 2, 18 + g, shown.lit, 1, { alpha: f * away, night: dark(), light: 0, lift: 0 }); }
    if (it.id === "now") { const c = tex["c_" + NOW.art]; if (c) R.pic(c, it.x + 5, y + 5, 26, 26, { round: 13, cookie: 1, turn: .2, alpha: away }); say(NOW.title, "bold", 13, it.x + 40, cy + 4.6, ink, { alpha: away }); }
    else if (it.id === "time") { const w = BEHIND[SKYISH()]; let x = it.x + 14; mark(w.mark, 20, x + 10, cy, ink, away); x += 27; x += say(w.now, "bold", 13.5, x, cy + 4.8, ink, { alpha: away }) + 13; x += say(DATE(), "mid", 13.5, x, cy + 4.8, ink, { alpha: away * .84 }) + 13; say(CLOCK(), "bold", 16, x, cy + 5.7, ink, { alpha: away }); }
    else mark(it.id, 20, it.x + 18, cy, ink, away);
  }
  const DRAW = { tile: drawTile, card: drawCard, cover: drawCover, pill: drawPill };
  function drawShelf() {
    const away = clamp(1 - scroll.v / 110), up = scroll.v * .9; if (away <= 0) return;
    const one = (s, k, slide) => { if (!s || k <= .01) return; const x = X0 + 4 + slide, a = s.app, alpha = k * away; if (a.title) { say(a.name, "bold", 13.5, x, 90 - up, shown.primary, { alpha }); say(a.title, "title", 37, x - 1.5, 128 - up, shown.ink, { alpha, space: look.style === "sea" ? 0 : -.7 }); say(a.line, "mid", 14, x, 151 - up, shown.quiet, { alpha }); } else say(a.name, "title", 37, x - 1.5, 140 - up, shown.ink, { alpha, space: -.7 }); };
    if (before) one(before, before.out, -before.dir * 14 * (1 - before.out)); if (shelf) one(shelf, shelf.k, shelf.dir * 22 * (1 - shelf.k));
  }

  let fresh = true, lastPage = ""; const spin = spring(0, 40, .72);
  function paintPage(y0 = scroll.v, plain = false) {
    const f = R.frames, b = BEHIND[behind()], still = stillName(), showArt = behind() === "art" && look.previews && !plain, fade = clamp(1 - y0 / 170), pan = s => [PICTURE[0] + s.pan, PICTURE[1] - y0 * .35, PICTURE[2], PICTURE[3]];
    const slot = s => s && tex[s.name] && showArt && s.k > 0 ? { tex: tex[s.name], k: s.k * fade, at: pan(s) } : null, A = slot(was), B = slot(art);
    if (b.sky) { if (!sky || sky.name !== behind() || sky.real !== look.real) sky = skyOf(behind(), look.real); } else sky = null;
    const key = sky ? "sky" + sky.t : JSON.stringify([shown.wash, shown.ground, shown.spot, A && [A.k, A.at, was.name], B && [B.k, B.at, art.name], still && !!tex[still], look, spin.v]);
    if (key === lastPage && !fresh) return; lastPage = key; fresh = false; if (sky) paintSky(); if (still && !tex[still]) load(still);
    R.page({ wash: shown.wash, ground: shown.ground, spot: shown.spot, turn: spin.v, kspot: behind() === "art" && look.style !== "sea" ? .85 : 0, a: A, b: B, sky: sky ? f.sky.tex : still ? tex[still] : null, ks: sky ? 1 : dark() ? .72 : .50, dusk: sky && dark() && !b.dusk ? 1 : 0 });
    R.soften(f.page, f.pageSoft, look.style === "sea" ? 7 : liquid() ? .5 : 5);
  }
  /** What the glass is made of in this look, over what's in [sharp] and [soft]. */
  function material(sharp, soft, o = {}) {
    const d = dark(); if (look.style === "original") return { sharp, soft, clear: 0, bend: 0, rim: 0, shade: d ? .10 : .05, ground: shown.ground, ...o };
    if (look.style === "sea") return { sharp, soft, clear: 0, bend: 16, rim: 0, shade: d ? .12 : .06, even: 1, ground: shown.ground, ...o };
    return { sharp, soft, clear: liquid() ? 1 : 0, bend: 35, rim: (d ? .95 : .62) * (liquid() ? 1.15 : 1), shade: d ? .11 : .05, ground: shown.ground, ...o };
  }
  const firm = v => look.style === "original" ? .94 : look.style === "sea" ? Math.min(.9, v + .14) : liquid() ? v - .08 : v;

  function home(target) {
    paintPage(); const y0 = scroll.v, f = R.frames, glass = material(f.page, f.pageSoft), away = pillAway(), dock = rows[1], mine = here();
    R.into(target); R.whole(f.page);
    if (away > 0) for (const it of rows[0].items) if (it.f.v < .98) R.glass([{ x: it.x, y: it.row.y - y0 * .55, w: it.w, h: 36, r: 18, color: shown.container, strength: firm(.5), ink: shown.onContainer }], { ...glass, alpha: away, even: 1 });
    if (dock.y - y0 > -110) R.glass([{ x: X0, y: dock.y - 10 - y0, w: WIDE, h: TILE.h + 20, r: 24, color: shown.bar, strength: firm(.46), ink: shown.barInk }], glass);
    drawShelf();
    for (const r of rows) {
      const y = r.y - y0; if (y > H + 40 || y + r.h < -70) continue;
      if (r.title) say(r.title, "head", 17.5, X0 + 4, y - 14, shown.ink, { alpha: smooth(-10, 30, y - 20) }); for (const it of r.items) if (it !== mine) DRAW[it.kind](it, y0);
    }
    if (!mine.hidden) DRAW[mine.kind](mine, y0);
  }

  // ------------------------------------------------ what's over it, and pages
  // over: one thing at a time on top of the home screen. page: Settings, the
  // screensaver or an app, in its place.
  let over = null, page = null, leaving = 0;
  function draw(target = null) {
    if (page && page.whole && page.whole()) page.draw(target);
    else if (over || page) { home(R.frames.scene); R.soften(R.frames.scene, R.frames.sceneSoft, over && over.blur || 8); R.into(target); R.whole(R.frames.scene); (page || over).draw(target); }
    else home(target);
    if (TV.drawToast) TV.drawToast();
    if (leaving > 0 && target !== R.frames.old) { R.into(target); R.whole(R.frames.old, leaving * leaving * (3 - 2 * leaving)); }
  }
  // ---- little pictures of the real thing, for Settings
  function still(style, f) {
    const was_ = { style: look.style, shown, from, to, turning, y: scroll.v, f: here().f.v, k: shelf && shelf.k }; look.style = style; scroll.v = 0; become(homeOf(here()) || SHOWS.cat, true); fresh = true; lastPage = ""; if (shelf) shelf.k = 1;
    const big = R.frames.scene; home(big); R.into(f); R.pic(big.tex, 0, 0, W, H); look.style = was_.style; shown = was_.shown; from = was_.from; to = was_.to; turning = was_.turning; scroll.v = was_.y; if (shelf) shelf.k = was_.k; fresh = true; lastPage = "";
  }
  function skyStill(name, f) {
    const old = sky; const made_ = sky && sky.name === name && sky.real === look.real ? sky : skyOf(name, look.real); if (look.real && made_.sprites.some(p => p.res && !tex[p.res])) return false; sky = made_; const t0 = sky.strike.at; if (sky.falls && sky.falls.bolts) sky.strike.at = sky.strike.t - .12; paintSky(); sky.strike.at = t0; R.page({ wash: shown.wash, ground: shown.ground, spot: shown.spot, sky: R.frames.sky.tex, ks: 1, dusk: dark() && !BEHIND[name].dusk ? 1 : 0 }); R.into(f); R.pic(R.frames.page.tex, 0, 0, W, H); sky = old; fresh = true; lastPage = "";
  }
  function pictureStill(name, f) { const d = dark(), n = "s_" + name + (d ? "" : "_L"); if (!tex[n]) { load(n); return false; } const t = tonesFor(BEHIND[name]); R.page({ wash: t.wash, ground: t.ground, spot: t.spot, sky: tex[n], ks: 1 }); R.into(f); R.pic(R.frames.page.tex, 0, 0, W, H); fresh = true; lastPage = ""; }
  /** Changes something big, and lets the old picture go out over the new one. */
  function change(f) { if (ready) { draw(R.frames.old); leaving = 1; } f(); fresh = true; lastPage = ""; wake(); }
  function restyle(o) {
    change(() => { Object.assign(look, o); if (o.rows) { const it = here(); lay(); const r = rows.findIndex(r => r.items.includes(it)); at = r < 0 ? { r: 1, i: 0 } : { r, i: rows[r].items.indexOf(it) }; } layStatus(); become(homeOf(here()) || (rows[1].items[0].app.art ? homeOf(rows[1].items[0]) : SHOWS.cat), true); });
  }

  // --------------------------------------------------------------- the clock
  let running = false, last = 0, awake = 0, ready = false;
  function step(dt) {
    let busy = false;
    for (let left = dt; left > 1e-6; left -= 1 / 240) { const s = Math.min(1 / 240, left); for (const p of springs) p.step(s); }
    for (const p of springs) if (!p.rest()) busy = true;
    if (turning < 1) { turning = Math.min(1, turning + dt / .38); const k = turning * turning * (3 - 2 * turning); for (const n of KEYS) shown[n] = mix(from[n], to[n], k); shown.hue = to.hue; busy = true; }
    if (leaving > 0) { leaving = Math.max(0, leaving - dt / .34); busy = true; }
    if (waitArt) { busy = true; waitArt.t -= dt; if (waitArt.t <= 0) { picture(waitArt.name, waitArt.dir); waitArt = null; } }
    if (art) { if (art.k < 1 && tex[art.name]) { art.k = Math.min(1, art.k + dt / .34); busy = true; } if (Math.abs(art.pan) > .05) { art.pan *= Math.exp(-dt * 6.5); busy = true; } else art.pan = 0; }
    if (was) { was.k -= dt / .22; busy = true; if (was.k <= 0) was = null; }
    if (shelf) { if (shelf.wait > 0) { shelf.wait -= dt; busy = true; } else if (shelf.k < 1) { shelf.k = Math.min(1, shelf.k + (1.002 - shelf.k) * (1 - Math.exp(-dt * 11))); busy = true; } } if (before) { before.out -= dt / .08; busy = true; if (before.out <= 0) before = null; }
    if (sky && !(page && page.whole && page.whole() && !page.sky)) { stepSky(dt); busy = true; }
    if (TV.stepToast && TV.stepToast(dt)) busy = true; if (over && over.step && over.step(dt)) busy = true; if (page && page.step && page.step(dt)) busy = true;
    return busy;
  }
  function loop(now) { const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const busy = step(dt); draw(); if (busy) awake = 6; if (awake-- > 0 && !resting) requestAnimationFrame(loop); else { running = false; last = 0; } }
  let resting = false;
  function wake() { if (FILM || !ready || resting) return; awake = 6; if (running) return; running = true; last = 0; requestAnimationFrame(loop); }

  // -------------------------------------------------------------- the remote
  function go(r, i, dir = 0) {
    const old = here(); at = { r, i }; const it = here(); old.f.to = 0; it.f.to = 1; const rw = it.row;
    if (rw.runs) { const left = it.x - rw.sx.to, right = left + it.w; if (left < X0) rw.sx.to = Math.max(0, it.x - X0); else if (right > X0 + WIDE) rw.sx.to = it.x + it.w - X0 - WIDE; }
    const top = rows.slice(2).find(q => q.id === rw.id), end = rows[rows.length - 1]; scroll.to = !top ? 0 : clamp(rw.y - (rw.grid ? 226 : rw.id === "listening" ? 196 : 208), 0, Math.max(0, end.y + end.h + 64 - H));
    const show = homeOf(it); if (show) become(show); if (rw.bar) { waitArt = { name: it.app.art || null, dir, t: .10 }; tell(it.app, dir); } spin.to += (dir || .6) * .22; wake();
  }
  function move(name) {
    const [dx, dy] = DIRS[name], r = rows[at.r]; if (dx) { const i = at.i + dx; if (i < 0 || i >= r.items.length) return nudge(dx); return go(at.r, i, dx); }
    const n = at.r + dy; if (n < 0 || n >= rows.length) return nudge(0);
    // Straight up or down: whichever is under it.
    const it = here(), x = it.x + it.w / 2 - r.sx.to, next = rows[n]; let best = 0, near = 1e9; next.items.forEach((o, i) => { const l = o.x - next.sx.to, d = x < l ? l - x : x > l + o.w ? x - l - o.w : 0; if (d < near) { near = d; best = i; } }); go(n, best);
  }
  function nudge(dx) { const it = here(); if (it.kind !== "pill") it.slide.s += dx * 130; wake(); }
  /** arrows, ok, hold, back, home, control, play */
  function press(name) {
    if (!ready) return; wake();
    if (page) return page.press(name); if (name === "control") return over && over.id === "control" ? over.close() : TV.control(); if (name === "home") { if (over) over.close(); return go(1, 0); }
    if (over) return over.press(name); if (DIRS[name]) return move(name); const it = here();
    if (name === "hold") return it.kind === "pill" ? null : TV.menu(it); if (name === "play") return TV.toast(NOW.paused ? "Playing" : "Paused", (NOW.paused = !NOW.paused) ? "pause" : "play");
    if (name === "back") return at.r === 1 ? null : go(1, 0);
    if (name === "ok") { if (it.kind !== "pill") return TV.launch(it); if (it.id === "control") return TV.control(); if (it.id === "time") return TV.weather(); if (it.id === "now") return TV.launch(rows[1].items.find(o => o.id === "glasscast") || it); if (it.id === "spark") return TV.toast("Opens Gemini", "spark"); TV.toast("Opens your TV's search", "search"); }
  }

  // ---------------------------------------------------------------- starting
  function fit() {
    const box = canvas.getBoundingClientRect(), s = FILM ? +(asked.get("film") || 2) : clamp(box.width * (devicePixelRatio || 1) / W, 1.4, 2.6); if (Math.abs(s - R.S) < .02 && canvas.width === Math.round(W * s)) return;
    R.size(s); said = new Map(); for (const k in marks) delete marks[k]; for (const k in made) delete made[k]; for (const it of kept.values()) it.made = null; sky = null; fresh = true; lastPage = "";
  }
  async function start() {
    await Promise.all(['700 30px "GT Display"', '400 13px "GT Serif"', '400 13px "GT Fig"', '600 13px "GT Fig"', '500 13px "GT Text"', '600 13px "GT Text"'].map(f => document.fonts.load(f)));
    fit(); lay(); const still = stillName();
    await Promise.all([...DOCK, ...REST].map(id => load("t_" + id)).concat(LISTENING.map(s => load("c_" + s.art)), load(APPS[DOCK[0]].art), still ? load(still) : []));
    const it = here(); it.f.jump(1); become(homeOf(it), true); picture(it.app.art); art.k = 1; tell(it.app); shelf.k = 1; shelf.wait = 0; ready = true; document.documentElement.classList.add("ready"); step(.001); draw(); wake();
    Promise.all([...DOCK.map(id => load(APPS[id].art)), ...WATCHING.map(s => load(s.art))]).then(() => { fresh = true; wake(); });
  }
  return {
    R, W, H, X0, WIDE, TILE, CARD, COVER, GROW, look, clamp, smooth, spring, lift, say, mark, words, measure, cut, sprite, snap, tex, load, waiting, mix, hex, css, tone, lch, plate, glowOf, pageTones, ring, material, firm, dark, behind, X, go, press, step, draw, wake, fit, start, change, restyle, lay, home, paintPage, kept, dockIds, restIds, watching, listening, skyNow, CLOCK, DATE, SKYISH, become, homeOf, tell, picture, edge7, springs, FILM, DIRS,
    get shown() { return shown; }, get rows() { return rows; }, get at() { return at; }, set at(v) { at = v; }, here, get scroll() { return scroll; }, get ready() { return ready; }, get sky() { return sky; }, rest(v) { resting = v; if (!v) wake(); },
    get over() { return over; }, set over(v) { over = v; wake(); }, get page() { return page; }, set page(v) { page = v; wake(); }, loaded: () => Promise.all(Object.values(waiting)), still, skyStill, pictureStill, toast() {}, menu() {}, control() {}, weather() {}, launch() {}
  };
})();
