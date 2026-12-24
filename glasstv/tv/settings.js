// Settings, on the same page the home screen stands on, and the screensaver.
(() => {
  if (!TV) return;
  const { R, W, H, look, clamp, smooth, spring, lift, say, mark, measure, tex, load, mix, hex, tone, dark, wake, restyle, springs, nearest } = TV;
  const NAV = [["look", "Appearance", "palette", "#2F7BF6"], ["back", "Background", "wall", "#35B56A"], ["home", "Home Screen", "widgets", "#F08A2C"], ["about", "About", "info", "#8B8B94"]];
  const LOOKS = [["material", "Material Glass"], ["original", "Original"], ["sea", "Sea Glass"]];
  const thumbs = {}; let todo = [];
  /** Little pictures of the real thing, made one at a time so nothing waits for them. */
  function thumb(key, make) { const id = key + "/" + dark() + look.real; if (thumbs[id]) return thumbs[id].tex; if (!todo.some(t => t.id === id)) todo.push({ id, make }); return null; }
  function develop() { const t = todo.shift(); if (!t) return false; const f = R.frame(400, 225); const ok = t.make(f); if (ok === false) { todo.push(t); return true; } R.mips(f); thumbs[t.id] = f; return true; }

  TV.settings = (open = "look") => {
    let tab = open, cur = null, inNav = true, items = []; const nav = NAV.map(([id, name, mk, color], i) => ({ id, name, mk, color, x: 46, y: 90 + i * 48, w: 216, h: 42, f: lift(), nav: true })), sy = spring(0, 200, 1);
    const set = (o, key) => () => restyle(typeof o === "function" ? o() : { [key]: o });
    const build = () => {
      items.forEach(it => springs.delete(it.f)); const L = 306, WD = 600; items = []; let y = 86;
      const seg = (name, mk, color, key, opts, o = {}) => { const row = { row: true, off: true, name, mk, color, x: L, y, w: WD, h: 56, first: o.first, last: o.last }; items.push(row); let x = L + WD - 12; for (const [v, text] of [...opts].reverse()) { const w = 30 + measure(text, "bold", 13); x -= w; items.push({ opt: true, text, x, y: y + 10, w, h: 36, on: () => look[key] === v, act: set(v, key) }); x -= 6; } y += 59; };
      const toggle = (name, mk, color, on, act, o = {}) => { items.push({ row: true, sw: true, name, mk, color, x: L, y, w: WD, h: 56, on, act, first: o.first, last: o.last }); y += 59; };
      const head = t => { items.push({ head: t, off: true, x: L, y: y - 8, w: 1, h: 20 }); y += 24; };
      if (tab === "look") {
        LOOKS.forEach(([id, name], i) => items.push({ tile: true, name, x: L + i * 206, y, w: 188, h: 106, on: () => look.style === id, act: set(id, "style"), pic: () => thumb("look" + id + look.glass + TV.behind(), f => TV.still(id, f)) })); y += 106 + 48;
        seg("Glass", "drop", "#2F7BF6", "glass", [["frosted", "Frosted"], ["liquid", "Liquid"]], { first: true }); seg("Theme", "auto", "#5E5CE6", "mode", [["light", "Light"], ["dark", "Dark"], ["auto", "Auto"]], { last: true });
      } else if (tab === "back") {
        const tile = (id, i, n = 4) => { const w = 141, h = 79, b = BEHIND[id === "LIVE" ? TV.skyNow() : id]; items.push({ tile: true, small: true, name: id === "LIVE" ? "Live Weather" : b.name, x: L + (i % n) * (w + 12), y: y + (i / n | 0) * (h + 34), w, h, live: id === "LIVE", on: () => look.behind === id, act: set(id, "behind"), pic: () => id === "art" ? tex.cat : b.sky ? thumb("sky" + (id === "LIVE" ? TV.skyNow() : id), f => TV.skyStill(id === "LIVE" ? TV.skyNow() : id, f)) : thumb("pic" + id, f => TV.pictureStill(id, f)) }); };
        ["art", "LIVE"].forEach((id, i) => tile(id, i)); y += 79 + 44; seg("Weather Style", "wall", "#35B56A", "real", [[false, "Material"], [true, "Realistic"]], { first: true, last: true }); y += 22;
        head("One Kind of Weather"); const skies = Object.keys(BEHIND).filter(k => BEHIND[k].sky); skies.forEach((id, i) => tile(id, i)); y += Math.ceil(skies.length / 4) * 113 + 20;
        head("Pictures"); const pics = Object.keys(BEHIND).filter(k => k !== "art" && !BEHIND[k].sky); pics.forEach((id, i) => tile(id, i)); y += Math.ceil(pics.length / 4) * 113;
      } else if (tab === "home") {
        toggle("Continue Watching", "watch", "#E5484D", () => look.rows.watching, () => restyle({ rows: { ...look.rows, watching: !look.rows.watching } }), { first: true });
        toggle("Continue Listening", "note", "#B05CE8", () => look.rows.listening, () => restyle({ rows: { ...look.rows, listening: !look.rows.listening } }));
        toggle("Previews Above the Dock", "saver", "#F08A2C", () => look.previews, () => restyle({ previews: !look.previews }), { last: true });
      } else items.push({ about: true, off: true, x: L, y, w: WD, h: 200 });
      items.forEach(it => it.f = lift()); items.tall = y;
    };
    build(); cur = nav.find(n => n.id === tab); cur.f.to = 1; cur.f.jump(1);
    const page = { id: "settings", whole: () => true, sky: true,
      step() { const more = todo.length > 0; if (more) develop(); return more; },
      draw(target) {
        TV.paintPage(400, true); R.into(target); R.whole(R.frames.page); const s = TV.shown, d = dark(), b = BEHIND[TV.behind()], busy = TV.behind() !== "art";
        if (busy) R.veil(s.ground, b.sky ? .12 : .42); say("Settings", "title", 30, 58, 62, s.ink, { space: look.style === "sea" ? 0 : -.5 });
        for (const n of nav) { const mine = n.id === tab, i = TV.button(n.x, n.y, n.w, n.h, 21, n.f.v, { ink: s.ink, fill: s.ink, fillA: mine ? (d ? .13 : .09) : 0 }); R.piece(n.x + 7, n.y + 7, 28, 28, 14, hex(n.color), 1, { light: 0, lift: 0 }); mark(n.mk, 16, n.x + 21, n.y + 21, [1, 1, 1]); say(n.name, "bold", 14, n.x + 46, n.y + 26, i); }
        const y0 = sy.v, name = NAV.find(n => n[0] === tab)[1]; say(name, "head", 17.5, 310, 62 - y0, s.ink, { alpha: clamp(1 - y0 / 40) });
        const card = d ? mix(s.ground, s.container, .62) : mix(s.ground, [1, 1, 1], .62);
        for (const it of items) {
          const x = it.x, y = it.y - y0, f = it.f.v; if (y > H + 20 || y + it.h < -40) continue;
          if (it.head) say(it.head, "head", 16, x + 4, y + 12, s.ink);
          else if (it.row) {
            const i = it.sw ? TV.button(x, y, it.w, it.h, 18, f, { ink: s.ink, fill: card, fillA: busy ? .78 : .92 }) : (R.piece(x, y, it.w, it.h, 18, card, busy ? .78 : .92, { night: d, light: 0, lift: 0 }), s.ink);
            R.piece(x + 14, y + 14, 28, 28, 14, hex(it.color), 1, { light: 0, lift: 0 }); mark(it.mk, 16, x + 28, y + 28, [1, 1, 1]); say(it.name, "bold", 14, x + 54, y + 33, i);
            if (it.sw) { const on = it.on(), w = 46, sx = x + it.w - 16 - w; R.piece(sx, y + 15, w, 26, 13, on ? (f > .5 ? s.litInk : s.primary) : i, on ? 1 : .2, { light: 0, lift: 0 }); R.piece(sx + (on ? w - 23 : 3), y + 18, 20, 20, 10, on ? (f > .5 ? s.lit : s.onPrimary) : i, on ? 1 : .8, { light: 0, lift: 0 }); }
          } else if (it.opt) { const i = TV.button(x, y, it.w, it.h, 18, f, { on: it.on(), ink: s.ink, fill: s.ink }); say(it.text, "bold", 13, x + it.w / 2, y + 22.6, i, { align: "center" }); }
          else if (it.tile) {
            const g = 1 + (it.small ? .09 : .075) * f, w = it.w * g, h = it.h * g, cx = x + it.w / 2, cy = y + it.h / 2, r = (it.small ? 14 : 18) * g, t = it.pic(); if (f > .01) R.glow(cx - w / 2, cy - h / 2, w, h, r, s.lit, (d ? .15 : .13) * clamp(f), 20);
            R.piece(cx - w / 2, cy - h / 2, w, h, r, card, 1, { light: 0, lift: 0 }); if (t) R.pic(t, cx - w / 2, cy - h / 2, w, h, { round: r });
            if (it.on()) { const q = it.small ? 20 : 24, bx = cx + w / 2 - q - 7, by = cy - h / 2 + 7; R.piece(bx, by, q, q, q / 2, s.primary, 1, { light: 0, lift: .1 }); mark("check", q * .68, bx + q / 2, by + q / 2, s.onPrimary); }
            say(it.name, "bold", it.small ? 12 : 13, cx, y + it.h + (it.small ? 20 : 22) + 4 * f, s.ink, { align: "center" });
          } else if (it.about) { const t = tex.icon; if (t) R.pic(t, x, y, 84, 84, { round: 19 }); say("GlassTV 1.0", "title", 26, x + 104, y + 38, s.ink); say("A home screen for your TV, by The Glass Maker", "mid", 13.5, x + 104, y + 62, s.quiet); }
        }
      },
      press(n) {
        if (n === "home") return leave(); if (n === "hold") return; if (n === "back") { if (cur.nav) return leave(); return to(nav.find(q => q.id === tab)); } if (n === "ok") { if (cur.nav) { const it = items.find(q => !q.off); return it && to(it); } return cur.act && cur.act(); }
        if (!TV.DIRS[n]) return; if (cur.nav) { if (n === "right") { const it = items.find(q => !q.off); if (it) to(it); return; } const it = nearest(nav, cur, n); if (it) { to(it); if (it.id !== tab) { tab = it.id; TV.change(() => { build(); sy.jump(0); }); } } return; }
        const it = nearest(items, cur, n); if (it && !(n === "left" && it.y + it.h < cur.y)) to(it); else if (n === "left") to(nav.find(q => q.id === tab));
      }
    };
    function to(it) { cur.f.to = 0; cur = it; cur.f.to = 1; if (!it.nav) { const first = items.find(q => !q.off); sy.to = it.y <= first.y + 1 ? 0 : clamp(it.y - (H - it.h) / 2, 0, Math.max(0, items.tall + 40 - H)); } wake(); }
    const leave = () => TV.change(() => { items.forEach(it => springs.delete(it.f)); nav.forEach(it => springs.delete(it.f)); springs.delete(sy); TV.page = null; });
    load("icon"); TV.change(() => { TV.page = page; });
  };

  // ----------------------------------------------------------- the screensaver
  TV.saver = () => {
    let t = 0; const b = () => BEHIND[TV.behind()], list = Object.keys(SHOWS).filter(k => tex[k]); list.forEach(k => load(k));
    const page = { id: "saver", whole: () => true, sky: true, step(dt) { t += dt; return true; },
      draw(target) {
        const sky = TV.behind() !== "art"; if (sky) { TV.paintPage(400, true); R.into(target); R.whole(R.frames.page); }
        else { R.into(target); const every = 14, n = Math.floor(t / every), k = smooth(0, 1.6, t % every), put = (i, a, p) => { const z = 1.04 + .05 * p, w = W * z, h = H * z; R.pic(tex[list[((i % list.length) + list.length) % list.length]], (W - w) * (.5 + .3 * Math.sin(i * 2.1)), (H - h) * .5, w, h, { alpha: a }); }; if (k < 1 && n > 0) put(n - 1, 1, 1 + (t % every) / every); put(n, n ? k : 1, (t % every) / every); }
        const dusky = sky ? dark() : true, ink = dusky ? [1, 1, 1] : TV.shown.ink; if (dusky) R.glow(40, H - 90, 210, 40, 20, [0, 0, 0], .42, 120);
        say(TV.CLOCK(), "title", 84, 56, H - 70, ink, { space: -2 }); say(new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), "bold", 17, 62, H - 42, ink, { alpha: .92 });
      }, press() { TV.change(() => { TV.page = null; }); } };
    TV.change(() => { TV.page = page; });
  };
})();
