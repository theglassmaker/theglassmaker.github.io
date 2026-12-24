// What comes up over the home screen: the menu that pulls out of an app when OK is
// held, Control Center, the forecast, an app opening, and a word or two at the foot.
(() => {
  if (!TV) return;
  const { R, W, H, X0, WIDE, TILE, CARD, COVER, GROW, look, clamp, smooth, spring, lift, say, mark, measure, cut, tex, load, mix, hex, tone, lch, plate, material, firm, dark, X, wake, restyle, pageTones, ring, springs } = TV;
  const lerp = (a, b, k) => a + (b - a) * k, done = (...s) => s.forEach(p => springs.delete(p));
  /** The nearest of [items] that way from [cur], or null. */
  const nearest = TV.nearest = (items, cur, name) => {
    const [dx, dy] = TV.DIRS[name], cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2; let best = null, near = 1e9;
    for (const it of items) {
      if (it === cur || it.off) continue; const x = it.x + it.w / 2, y = it.y + it.h / 2, ahead = dx ? (x - cx) * dx : (y - cy) * dy; if (ahead < 4) continue;
      const aside = dx ? Math.max(0, Math.abs(y - cy) - (it.h + cur.h) / 2 + 6) : Math.max(0, Math.abs(x - cx) - (it.w + cur.w) / 2 + 6), d = ahead + aside * 5 + Math.abs(dx ? y - cy : x - cx) * .15; if (d < near) { near = d; best = it; }
    }
    return best;
  };
  const clear = a => ({ fill: TV.shown.onContainer, a });
  /** A flat piece with something on it. The one the remote is on is filled, a little bigger, with the least of a glow. */
  TV.button = (x, y, w, h, r, f, o = {}) => {
    const s = TV.shown, on = o.on, g = 2.5 * f, k = clamp(f), al = o.alpha === undefined ? 1 : o.alpha, flat = { alpha: al, night: dark(), light: look.style === "original" ? 0 : .55, lift: 0 };
    if (k > .01) R.glow(x - g, y - g, w + g * 2, h + g * 2, r + g, s.lit, (dark() ? .11 : .10) * k * al, 20);
    if (k < 1 && (on || o.fillA !== 0)) on ? R.piece(x, y, w, h, r, s.primary, 1, flat) : R.piece(x, y, w, h, r, o.fill || s.onContainer, o.fillA === undefined ? (dark() ? .12 : .085) : o.fillA, flat);
    if (k > .01) R.piece(x - g, y - g, w + g * 2, h + g * 2, r + g, s.lit, 1, { alpha: k * al, light: 0, lift: 0, night: dark() });
    return mix(on ? s.onPrimary : o.ink || s.onContainer, s.litInk, k);
  };

  // --------------------------------------------------------------- the menu
  const linesFor = it => {
    if (it.kind === "tile") {
      const dock = it.row.bar;
      return [{ mark: "play", text: "Open " + (dock && it.app.title && it.app.title.length < 15 ? it.app.title : it.app.name), act: () => TV.launch(it) }, { mark: "move", text: "Move", act: () => carry(it) },
        dock ? { mark: "unpin", text: "Take Off the Dock", act: () => shift(it, TV.dockIds, TV.restIds) } : { mark: "pin", text: "Put on the Dock", act: () => shift(it, TV.restIds, TV.dockIds) },
        { mark: "folder", text: "Put in a Folder", act: () => TV.toast("Pick a folder, or name a new one", "folder") }, { mark: "edit", text: "Edit Tile", act: () => TV.toast("Name, picture and color", "edit") }, { mark: "hide", text: "Hide", act: () => remove(it, dock ? TV.dockIds : TV.restIds, it.id) }];
    }
    if (it.kind === "card") return [{ mark: "play", text: "Resume", act: () => TV.launch(it) }, { mark: "again", text: "Start Over", act: () => TV.launch(it) }, { mark: "remove", text: "Remove", act: () => remove(it, TV.watching, it.show) }];
    return [{ mark: it.show.playing ? "pause" : "play", text: it.show.playing ? "Pause" : "Play", act: () => TV.toast(it.show.playing ? "Paused" : it.show.title, it.show.playing ? "pause" : "play") }, { mark: "later", text: "Play Next", act: () => TV.toast("Playing next", "later") }, { mark: "remove", text: "Remove", act: () => remove(it, TV.listening, it.show) }];
  };
  /** Sets out again, and lets what moved slide to its new place. */
  function reset(change, to) {
    const before = new Map(); for (const r of TV.rows) for (const it of r.items) before.set(it, X(it)); change(); TV.here().f.to = 0; TV.lay();
    for (const r of TV.rows) for (const it of r.items) if (before.has(it) && it.kind !== "pill") { const d = before.get(it) - (it.x - r.sx.v); if (Math.abs(d) > 1 && Math.abs(d) < 400) it.slide.jump(d); it.slide.to = 0; }
    const r = to ? TV.rows.findIndex(q => q.items.includes(to)) : Math.min(TV.at.r, TV.rows.length - 1), i = to && r >= 0 ? TV.rows[r].items.indexOf(to) : Math.min(TV.at.i, TV.rows[Math.max(1, r)].items.length - 1); TV.at = { r: Math.max(1, r), i: Math.max(0, i) }; TV.go(TV.at.r, TV.at.i);
  }
  const remove = (it, list, what) => reset(() => { const i = list.indexOf(what); if (i >= 0 && list.length > 1) list.splice(i, 1); });
  const shift = (it, a, b) => { if (a.length < 2) return; if (b === TV.dockIds && b.length >= 6) return TV.toast("The dock holds six", "info"); reset(() => { a.splice(a.indexOf(it.id), 1); b === TV.dockIds ? b.push(it.id) : b.unshift(it.id); }, it); };
  function carry(it) {
    const list = it.row.bar ? TV.dockIds : TV.restIds; it.held = .05;
    TV.over = { id: "carry", blur: 8, draw() { DRAWN(it); }, press(n) {
      const i = list.indexOf(it.id), per = it.row.bar ? 1 : 6, j = n === "left" ? i - 1 : n === "right" ? i + 1 : n === "up" ? i - per : n === "down" ? i + per : i;
      if (n === "ok" || n === "back" || n === "hold") { it.held = 0; TV.over = null; return; } if (j !== i && j >= 0 && j < list.length && !(it.row.bar && (n === "up" || n === "down"))) reset(() => { list.splice(i, 1); list.splice(j, 0, it.id); }, it);
    } };
  }
  /** What the remote was on, over the page that has gone behind. */
  function DRAWN(it, veil = 1) {
    R.veil([0, 0, 0], (dark() ? .34 : .20) * veil); const y0 = TV.scroll.v, f = it.f.v, h0 = it.kind === "tile" ? TILE : it.kind === "card" ? CARD : COVER, s = 1 + (GROW[it.kind] - 1) * f + (it.held || 0), w = h0.w * s, h = h0.h * s, cx = X(it) + it.w / 2, cy = it.row.y + h0.h / 2 - (it.kind === "card" ? 0 : 2 * f) - y0;
    if (it.held) { const a = TV.shown.ink, k = .5 + .5 * Math.sin(performance.now() / 260); mark("left", 26, cx - w / 2 - 15 - k * 2, cy, a); mark("right", 26, cx + w / 2 + 15 + k * 2, cy, a); }
    const t = it.kind === "tile" ? tex["t_" + it.id] : it.kind === "cover" ? tex["c_" + it.show.art] : null; R.glow(cx - w / 2, cy - h / 2, w, h, h0.r * s, TV.glowOf(it), .22, 24);
    if (it.kind === "card") { const m = it.made && Object.values(it.made)[0]; if (m) R.pic(m.tex, cx - w / 2, cy - h / 2, w, h, { round: h0.r * s, part: [0, 0, CARD.w / m.w, CARD.h / m.h] }); } else if (t) R.pic(t, cx - w / 2, cy - h / 2, w, h, { round: h0.r * s });
    return { cx, cy, w, h, r: h0.r * s };
  }
  TV.menu = it => {
    const lines = linesFor(it), LW = 40 + Math.max(...lines.map(l => measure(l.text, "bold", 14))) + 26, LH = 42, GAP = 7, dim = spring(0, 200, 1); let at = 0, t = 0, shut = false;
    lines.forEach((l, i) => { l.k = spring(0, 230, .68); l.f = lift(); l.wait = i * .032; }); lines[0].f.to = 1; dim.to = 1;
    const menu = { id: "menu", blur: 8,
      step(dt) { t += dt; let left = false; for (const l of lines) { if (!shut && l.k.to === 0) { l.wait -= dt; if (l.wait <= 0) l.k.to = 1; left = true; } } if (shut && lines.every(l => l.k.v < .04)) { for (const l of lines) done(l.k, l.f); done(dim); TV.over = null; const go = menu.after; if (go) go(); } return left || shut; },
      draw() {
        const s = TV.shown, veil = clamp(dim.v), box = place(), f = R.frames, glass = material(f.scene, f.sceneSoft, { even: 1, bend: look.style === "material" ? 24 : 0 }), pieces = [];
        R.veil([0, 0, 0], (dark() ? .34 : .20) * veil);
        const right = box.cx + box.w / 2 + 16 + LW < W - 20, x1 = right ? box.cx + box.w / 2 + 16 : box.cx - box.w / 2 - 16 - LW, tall = lines.length * (LH + GAP) - GAP, y1 = clamp(box.cy - tall / 2, 22, H - 22 - tall);
        // All of one drop at first, that comes out from under the picture and parts into the choices.
        pieces.push({ x: box.cx - box.w / 2 + 8, y: box.cy - box.h / 2 + 8, w: box.w - 16, h: box.h - 16, r: 14, color: s.container, strength: firm(.6), pull: 0 });
        lines.forEach((l, i) => { const k = l.k.v, e = clamp(k), w = lerp(30, LW, smooth(.30, 1, e)) + (k - e) * 60, h = lerp(26, LH, e), cy = lerp(box.cy, y1 + i * (LH + GAP) + LH / 2, k), gone = right ? box.cx + box.w / 2 - 34 : box.cx - box.w / 2 + 4; const g = 2 * l.f.v; l.box = { x: right ? lerp(gone, x1, k) : lerp(gone, x1 + LW, k) - (k < .02 ? 0 : w) * 1, y: cy - h / 2, w, h, k };
          if (!right) l.box.x = lerp(box.cx - box.w / 2 + 34, x1 + LW, k) - w;
          pieces.push({ x: l.box.x - g, y: l.box.y - g, w: w + g * 2, h: h + g * 2, r: 21 + g, color: mix(s.container, s.lit, clamp(l.f.v)), strength: lerp(firm(.62), .96, clamp(l.f.v)), ink: mix(s.onContainer, s.litInk, clamp(l.f.v)), pull: 20 * (1 - smooth(.62, 1, e)) + .01 }); });
        R.glass(pieces.filter((p, i) => i === 0 || lines[i - 1].k.v > .02), glass); DRAWN(it, 0);
        lines.forEach(l => { const b = l.box, a = smooth(.62, .96, b.k), ink = mix(s.onContainer, s.litInk, clamp(l.f.v)); mark(l.mark, 20, b.x + 25, b.y + b.h / 2, ink, a); say(l.text, "bold", 14, b.x + 43, b.y + b.h / 2 + 5, ink, { alpha: a }); });
      },
      close(after) { if (shut) return; shut = true; menu.after = after; dim.to = 0; lines.forEach(l => { l.k.k = 420; l.k.c = 2 * .95 * Math.sqrt(420); l.k.to = 0; }); wake(); },
      press(n) { if (shut) return; const side = place().cx < W / 2; if (n === "up" || n === "down") { const j = clamp(at + (n === "up" ? -1 : 1), 0, lines.length - 1); if (j !== at) { lines[at].f.to = 0; at = j; lines[at].f.to = 1; } } else if (n === "ok") menu.close(lines[at].act); else if (n === "back" || n === "left" && side || n === "right" && !side) menu.close(); }
    };
    function place() { const h0 = it.kind === "tile" ? TILE : it.kind === "card" ? CARD : COVER, f = it.f.v, s = 1 + (GROW[it.kind] - 1) * f; return { cx: X(it) + it.w / 2, cy: it.row.y + h0.h / 2 - TV.scroll.v, w: h0.w * s, h: h0.h * s }; }
    TV.over = menu;
  };

  // ------------------------------------------- a sheet of glass, out of a pill
  function sheet(id, pill, box, items, paint, first = 0) {
    const p = spring(0, 190, .74); p.to = 1; let shut = false, cur = items[first]; for (const it of items) it.f = lift(); cur.f.to = 1;
    const o = { id, blur: 15,
      step() { if (shut && p.v < .03) { done(p); items.forEach(it => done(it.f)); TV.over = null; if (o.after) o.after(); } return shut; },
      draw() {
        const k = p.v, e = clamp(k), s = TV.shown, f = R.frames, y0 = pill.row.y - TV.scroll.v * .55, over = (k - e) * 14, x = lerp(pill.x, box.x, e) - over, y = lerp(y0, box.y, e), w = lerp(pill.w, box.w, e) + over * 2, h = lerp(36, box.h, e) + over * 2;
        R.veil([0, 0, 0], (dark() ? .30 : .14) * e); R.glass([{ x, y, w, h, r: lerp(18, box.r, e), color: s.container, strength: firm(.56), ink: s.onContainer }], material(f.scene, f.sceneSoft, { bend: look.style === "material" ? 30 : 0, even: 0 }));
        const a = smooth(.62, .98, k); if (a > 0) paint(box.x + (x - box.x) * .5, box.y, a, cur);
      },
      close(after) { if (shut) return; shut = true; o.after = after; p.k = 330; p.c = 2 * .95 * Math.sqrt(330); p.to = 0; wake(); },
      press(n) { if (shut) return; if (n === "back") return o.close(); if (n === "ok") return cur.act && cur.act(o); if (!TV.DIRS[n]) return; const it = nearest(items, cur, n); if (it) { cur.f.to = 0; cur = it; cur.f.to = 1; } else if (n === "left" && id === "control") o.close(); wake(); }
    };
    TV.over = o; return o;
  }
  const HOURS = [0, 15, 30, 45, 60]; let sleep = 0;
  TV.control = () => {
    const P = 12, IN = 312, half = 152, pill = TV.rows[0].items[4], seg = 100, two = (id, i, y, mk, name, state, on, act) => ({ id, x: P + i * (half + 8), y, w: half, h: 58, tile: true, mk, name, state, on, act });
    const items = [
      { id: "b", x: P + 112, y: P + 56, w: 44, h: 34, r: 17, mk: "back30", act() {} }, { id: "play", x: P + 162, y: P + 56, w: 74, h: 34, r: 14, mk: () => NOW.paused ? "play" : "pause", on: () => true, act() { NOW.paused = !NOW.paused; } }, { id: "f", x: P + 242, y: P + 56, w: 44, h: 34, r: 17, mk: "fwd", act() {} },
      ...["light", "dark", "auto"].map((m, i) => ({ id: m, x: P + i * (seg + 6), y: 120, w: seg, h: 42, r: 21, mk: m, name: m[0].toUpperCase() + m.slice(1), on: () => look.mode === m, act: () => restyle({ mode: m }) })),
      two("live", 0, 172, () => BEHIND[TV.SKYISH()].mark, "Live Weather", () => look.behind === "LIVE" ? "On" : "Off", () => look.behind === "LIVE", () => restyle({ behind: look.behind === "LIVE" ? "art" : "LIVE" })),
      two("sleep", 1, 172, "sleep", "Sleep Timer", () => sleep ? sleep + " min" : "Off", () => sleep > 0, () => { sleep = HOURS[(HOURS.indexOf(sleep) + 1) % 5]; }),
      two("saver", 0, 238, "saver", "Screensaver", () => "Start now", () => false, o => o.close(() => TV.saver())), two("blue", 1, 238, "bluetooth", "Bluetooth", () => "Remotes, speakers", () => false, o => o.close(() => TV.toast("Opens your TV's Bluetooth", "bluetooth"))),
      two("net", 0, 304, "wifi", "Internet", () => "Connected", () => false, o => o.close(() => TV.toast("Opens your TV's network settings", "wifi"))), two("show", 1, 304, "display", "Display", () => "Picture and sound", () => false, o => o.close(() => TV.toast("Opens picture and sound", "display"))),
      { id: "edit", x: P, y: 372, w: half, h: 42, r: 21, mk: "widgets", name: "GlassTV", act: o => o.close(() => TV.settings()) }, { id: "set", x: P + half + 8, y: 372, w: half, h: 42, r: 21, mk: "settings", name: "TV Settings", act: o => o.close(() => TV.toast("Opens your TV's own settings", "settings")) }
    ];
    sheet("control", pill, { x: X0 + WIDE - 336 + 6, y: 16, w: 336, h: 426, r: 30 }, items, (x, y, a) => {
      const s = TV.shown, c = SHOWS[NOW.art], d = dark(), [own, hue] = plate({ show: { art: NOW.art } }), fill = tone(hue, Math.min(own * 1.6, 30), d ? 27 : 82), ink = d ? tone(hue, 6, 96) : tone(hue, 14, 13);
      R.piece(x + P, y + P, IN, 100, 21, fill, 1, { alpha: a, night: d, light: look.style === "original" ? 0 : .7, lift: 0 }); const t = tex["c_" + NOW.art]; if (t) { R.pic(t, x + P + 14, y + P + 12, 76, 76, { round: 38, cookie: 1, turn: 0, alpha: a }); R.pic(ring(NOW, 92, 4, "cc").tex, x + P + 6, y + P + 4, 92, 92, { alpha: a }); }
      say(cut(NOW.title, "bold", 13.5, 186), "bold", 13.5, x + P + 112, y + P + 27, ink, { alpha: a }); say(NOW.line, "mid", 11.5, x + P + 112, y + P + 43, ink, { alpha: a * .8 });
      for (const it of items) {
        const f = it.f.v, on = it.on && it.on(), bx = x + it.x, by = y + it.y, mk = typeof it.mk === "function" ? it.mk() : it.mk;
        if (it.tile) { const i = TV.button(bx, by, it.w, it.h, 19, f, { on, alpha: a }); mark(mk, 21, bx + 25, by + 29, i, a); say(it.name, "bold", 12.5, bx + 44, by + 26, i, { alpha: a }); say(it.state(), "mid", 10.5, bx + 44, by + 41, i, { alpha: a * .82 }); }
        else if (it.name) { const i = TV.button(bx, by, it.w, it.h, it.r, f, { on, alpha: a }), w = 26 + measure(it.name, "bold", 13), l = bx + it.w / 2 - w / 2; mark(mk, 18, l + 9, by + it.h / 2, i, a); say(it.name, "bold", 13, l + 25, by + it.h / 2 + 4.6, i, { alpha: a }); }
        else { const i = TV.button(bx, by, it.w, it.h, it.r, f, { on, alpha: a, ink, fill: ink }); mark(mk, 20, bx + it.w / 2, by + it.h / 2, i, a); }
      }
    }, 1);
  };
  TV.weather = () => {
    const pill = TV.rows[0].items[1], w = 324, items = [{ id: "city", x: 12, y: 178, w: 146, h: 40, r: 20, mk: "place", name: "Change City", act: o => o.close(() => TV.toast("Type a city", "place")) }, { id: "live", x: 166, y: 178, w: 146, h: 40, r: 20, mk: "wall", name: "On My Home", on: () => look.behind === "LIVE", act: () => restyle({ behind: look.behind === "LIVE" ? "art" : "LIVE" }) }];
    sheet("weather", pill, { x: clamp(pill.x + pill.w - w, X0, 906 - w), y: 16, w, h: 230, r: 30 }, items, (x, y, a) => {
      const s = TV.shown, i = s.onContainer, now = BEHIND[TV.SKYISH()]; mark(now.mark, 40, x + 38, y + 44, i, a); say(now.now, "title", 33, x + 66, y + 55, i, { alpha: a }); say("Seoul", "bold", 15, x + w - 20, y + 40, i, { alpha: a, align: "right" }); say(now.say, "mid", 12, x + w - 20, y + 57, i, { alpha: a * .8, align: "right" });
      WEEK.forEach((d, n) => { const cx = x + 36 + n * 63; say(d[0], "mid", 11.5, cx, y + 94, i, { alpha: a * .84, align: "center" }); mark(d[1], 24, cx, y + 114, i, a); say(d[2], "bold", 13, cx, y + 145, i, { alpha: a, align: "center" }); say(d[3], "mid", 11.5, cx, y + 161, i, { alpha: a * .7, align: "center" }); });
      for (const it of items) { const c = TV.button(x + it.x, y + it.y, it.w, it.h, it.r, it.f.v, { on: it.on && it.on(), alpha: a }), q = 25 + measure(it.name, "bold", 12.5), l = x + it.x + it.w / 2 - q / 2; mark(it.mk, 17, l + 8, y + it.y + 20, c, a); say(it.name, "bold", 12.5, l + 23, y + it.y + 24.5, c, { alpha: a }); }
    });
  };

  // --------------------------------------------------------------- an app opens
  TV.launch = it => {
    const h0 = it.kind === "tile" ? TILE : it.kind === "card" ? CARD : COVER, color = hex(it.app ? it.app.color : SHOWS[it.show.art].foot), k = spring(0, 120, 1), y0 = TV.scroll.v, id = it.app ? it.id : null; k.to = 1; let shut = false;
    const c0 = { x: X(it) + it.w / 2, y: it.row.y + h0.h / 2 - y0 }, page = { id: "app", whole: () => k.v > .995 && !shut,
      step() { if (shut && k.v < .012) { done(k); TV.page = null; } return shut; },
      draw() {
        const e = clamp(k.v), s = GROW[it.kind], w = lerp(h0.w * s, W + 60, e), h = lerp(h0.h * s, H + 60, e), cx = lerp(c0.x, W / 2, e), cy = lerp(c0.y, H / 2, e), r = lerp(h0.r * s, 30, e);
        R.piece(cx - w / 2, cy - h / 2, w, h, r, color, 1, { light: 0, lift: 0 });
        if (id) { const g = lerp(s, 2.1, e), tw = TILE.w * g, th = TILE.h * g; R.pic(tex["t_" + id], cx - tw / 2, cy - th / 2, tw, th, { round: TILE.r * g }); }
        else { const t = tex[it.show.art] || tex["c_" + it.show.art]; if (t) R.pic(t, cx - w / 2, cy - h / 2, w, w * 9 / 16 > h ? w * 9 / 16 : h, { round: r }); }
        const a = smooth(.9, 1, e); say(id ? "Press Back to go home" : it.show.title, id ? "mid" : "title", id ? 13 : 30, W / 2, H - 44, lch(color)[2] > 62 && id ? [.1, .1, .1] : [1, 1, 1], { align: "center", alpha: a * (id ? .72 : 1) });
      },
      press(n) { if (shut || n === "hold") return; if (n === "back" || n === "home" || n === "ok") { shut = true; k.k = 150; k.c = 2 * Math.sqrt(150); k.to = 0; wake(); } }
    }; TV.page = page;
  };

  // -------------------------------------------------------------- a word or two
  let toast = null; const DRAW0 = TV.draw;
  TV.toast = (text, mk) => { if (toast) done(toast.k); toast = { text, mk, k: spring(0, 260, .74), t: 1.9 }; toast.k.to = 1; wake(); };
  TV.stepToast = dt => { if (!toast) return false; toast.t -= dt; if (toast.t <= 0) toast.k.to = 0; if (toast.t < 0 && toast.k.v < .02) { done(toast.k); toast = null; } return true; };
  TV.drawToast = () => { if (!toast) return; const s = TV.shown, k = toast.k.v, w = 52 + measure(toast.text, "bold", 13.5) + 8, y = lerp(H + 8, H - 66, k); R.piece(W / 2 - w / 2, y, w, 40, 20, s.lit, .97, { night: dark(), light: 0, lift: .12, alpha: clamp(k * 1.4) }); mark(toast.mk, 18, W / 2 - w / 2 + 24, y + 20, s.litInk, clamp(k)); say(toast.text, "bold", 13.5, W / 2 - w / 2 + 40, y + 24.8, s.litInk, { alpha: clamp(k) }); };
})();
