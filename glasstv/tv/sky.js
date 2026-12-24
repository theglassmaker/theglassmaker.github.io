// The skies, live: GlassCast's own (Broad.kt, Skies.kt), laid out for a wide screen,
// 1664 by 891 with 40 to spare at each side. Clouds drift, rain and snow fall.
// Everything that moves is a picture that's only slid along, so a TV can keep it up.
const Skies = (() => {
  const WIDE = 1664, TALL = 891, SPARE = 40, TAU = Math.PI * 2;
  const rng = s => { const next = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { to: (a = 1) => next() * a, of: (a, b) => a + next() * (b - a) }; };
  const GROUND = {
    CLEAR: ["#a9d5ff", "#e3f2ff", "#fbfdff"], SUNRISE: ["#a9c0ff", "#e9d8f7", "#ffe3cf"], SUNSET: ["#ffc39a", "#ffdcc8", "#fff1ea"], CLOUDY: ["#cdd8e6", "#e3e9f1", "#f5f7fa"],
    RAIN: ["#17202f", "#1f2b3e", "#26354a"], STORM: ["#14162a", "#23264a", "#3a3a68"], SNOW: ["#c9dcf2", "#e4eefa", "#ffffff"], NIGHT: ["#0a0c22", "#141536", "#232048"]
  };
  const FALLS = { RAIN: { kind: "rain", slant: [.26, .24] }, STORM: { kind: "rain", slant: [.42, .34], bolts: true }, SNOW: { kind: "snow" }, NIGHT: { kind: "stars" } };

  // ---- drawn ----
  const pen = g => {
    const p = {
      ell(c, x, y, a, b, t = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); g.fill(); },
      at(x, y, a, k, f) { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); f(); g.restore(); },
      fill(c, f) { g.fillStyle = c; g.beginPath(); f(g); g.fill(); },
      line(c, w, f) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); f(g); g.stroke(); },
      // A hill as it is on a phone, drawn out into a longer one.
      long(turned, c, from, f) { g.save(); if (turned) g.translate(WIDE, 0); g.scale(WIDE / 491 * (turned ? -1 : 1), 1); g.fillStyle = c; g.beginPath(); g.moveTo(-14, 960); g.lineTo(-14, from); g.lineTo(0, from); f(g); g.lineTo(505, 960); g.closePath(); g.fill(); g.restore(); }
    };
    return p;
  };
  const cloud = (body, foot, gloss = "#ffffff66") => g => {
    const p = pen(g), shape = new Path2D(); shape.roundRect(-74, -4, 148, 38, 19); for (const [x, y, r] of [[-34, -8, 28], [4, -26, 38], [42, -6, 26]]) { shape.moveTo(x + r, y); shape.arc(x, y, r, 0, TAU); }
    g.translate(80, 70); g.fillStyle = body; g.fill(shape); g.clip(shape); p.ell(foot, 14, 40, 96, 22); p.ell(gloss, -4, -44, 26, 9, -.3);
  };
  const bolt = g => { const s = () => { g.moveTo(12, -52); g.lineTo(-24, 8); g.lineTo(-3, 8); g.lineTo(-13, 54); g.lineTo(26, -12); g.lineTo(5, -12); g.lineTo(20, -52); g.closePath(); }; const p = pen(g); g.translate(60, 80); p.line("#ffd45c22", 34, s); p.line("#ffd45c", 9, s); p.fill("#ffd45c", s); p.line("#fff0b8", 4, () => { g.moveTo(11, -46); g.lineTo(-14, 0); }); };
  const balloon = (one, two) => g => {
    const p = pen(g), skin = new Path2D("M-10,44 C-16,28 -42,14 -42,-14 C-42,-40 -23,-58 0,-58 C23,-58 42,-40 42,-14 C42,14 16,28 10,44 Z"); g.translate(50, 66);
    p.line("#8a6f86", 1.8, () => { g.moveTo(-8, 43); g.lineTo(-6, 60); g.moveTo(8, 43); g.lineTo(6, 60); }); p.fill("#a9785f", () => g.roundRect(-8, 58, 16, 13, 4));
    g.fillStyle = one; g.fill(skin); g.clip(skin); p.ell(two, 0, -10, 27, 62); p.ell(one, 0, -10, 12, 60); p.ell("#ffffff55", -20, -34, 8, 15, .5);
  };
  const tree = g => { const p = pen(g); g.translate(40, 96); for (let i = 0; i < 3; i++) { const up = -92 + i * 22; p.fill("#9dbfd9", () => { g.moveTo(0, up); g.lineTo(-17 - i * 7, -52 + i * 24); g.lineTo(17 + i * 7, -52 + i * 24); g.closePath(); }); p.fill("#f5faff", () => { g.moveTo(0, up); g.lineTo(-10, up + 22); g.lineTo(-3, up + 18); g.lineTo(3, up + 23); g.lineTo(10, up + 20); g.closePath(); }); } };
  const bird = g => { g.translate(16, 14); pen(g).line("#a8566a", 2.6, () => { g.moveTo(-13, -5); g.quadraticCurveTo(-6, -11, 0, 0); g.quadraticCurveTo(6, -11, 13, -5); }); };

  /** What's in a drawn sky, back to front: puff() is a cloud, art() a picture of its own, both in the stage's units. */
  function drawn(sky, add) {
    const puffs = (v, body, foot, at, gloss) => { for (let i = 0; i < at.length; i += 3) add.puff(at[i], at[i + 1], at[i + 2], cloud(body, foot, gloss), body + foot + gloss, v); };
    const art = (x, y, w, h, key, draw, o) => add.art(x, y, w, h, key, draw, o);
    const long = (y, h, key, turned, c, from, f) => art(0, y, WIDE, h, key, g => { g.translate(0, -y); pen(g).long(turned, c, from, f); });
    if (sky === "CLEAR") {
      art(1162, -44, 352, 352, "sun", g => { const p = pen(g); g.translate(176, 176); p.ell("#fff3c455", 0, 0, 176, 176); p.fill("#ffe08a", () => { for (let i = 0; i <= 200; i++) { const a = i / 200 * TAU, r = 108 * (1 - .13 * (.5 - .5 * Math.cos(12 * a))); g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } }); p.ell("#ffcb45", 0, 0, 68, 68); p.ell("#ffde80", -16, -21, 33, 24, -.6); }, { turns: .05 });
      puffs(3, "#ffffffcc", "#e6f1fbcc", [742, 214, .62, 1130, 392, .7, 396, 470, .66]); puffs(6, "#ffffff", "#e2effb", [960, 166, .96, 262, 352, 1.12, 1452, 470, 1.06, 806, 566, 1]); puffs(10, "#ffffff", "#dcebfa", [570, 300, .78, 1236, 646, 1.34, 150, 676, 1.4, 690, 806, 1.62, 1540, 800, 1.2]);
    } else if (sky === "SUNRISE") {
      art(922, 426, 452, 452, "sun", g => { const p = pen(g); g.translate(226, 226); p.ell("#fff3cf3d", 0, 0, 226, 226); p.ell("#fff0c25c", 0, 0, 160, 160); p.ell("#ffeab080", 0, 0, 107, 107); p.ell("#ffdf92", 0, 0, 64, 64); p.ell("#ffeab5", -13, -20, 33, 22, -.5); });
      puffs(3, "#f4efff", "#dcd9fb", [720, 176, .56, 1380, 118, .5]); puffs(4, "#fff3f2", "#f3d9ec", [420, 330, .62, 1470, 372, .7]);
      long(600, 300, "h0", false, "#c9c9f6", 668, g => { g.bezierCurveTo(110, 612, 210, 660, 300, 676); g.bezierCurveTo(380, 690, 430, 636, 491, 648); });
      for (const [x, y, k, a, b, i] of [[1000, 226, .96, "#ff9d90", "#fff1dc", 0], [1272, 330, .58, "#8f9ff0", "#fdeef4", 1], [560, 420, .44, "#f0b46f", "#fff4dd", 2]]) art(x - 50 * k, y - 66 * k, 100 * k, 140 * k, "b" + i, g => { g.scale(k, k); balloon(a, b)(g); }, { floats: 7 + i * 2, v: 2.2 - i * .5 });
      puffs(6, "#fff6f4", "#f6d9e8", [236, 276, .92, 806, 500, .84, 1546, 520, .9]);
      art(-80, 690, 1840, 66, "mist", g => pen(g).fill("#f1eafcb8", () => { for (const [x, y, w] of [[0, 4, 560], [720, 30, 760], [1380, 0, 460]]) g.roundRect(x, y, w, 34, 17); }), { sways: 18 });
      long(660, 240, "h1", true, "#adb4f0", 752, g => { g.bezierCurveTo(90, 690, 190, 720, 280, 762); g.bezierCurveTo(360, 796, 420, 716, 491, 726); });
      art(300, 774, 1400, 44, "mist2", g => pen(g).fill("#f4eefdb0", () => { g.roundRect(0, 12, 520, 30, 15); g.roundRect(760, 0, 640, 30, 15); }), { sways: -22 });
      long(740, 170, "h2", false, "#929de2", 826, g => { g.bezierCurveTo(120, 812, 190, 762, 280, 784); g.bezierCurveTo(370, 808, 430, 826, 491, 804); });
    } else if (sky === "SUNSET") {
      art(770, 50, 760, 760, "sun", g => { g.translate(130, 50); const w = g.createRadialGradient(250, 330, 0, 250, 330, 380); w.addColorStop(0, "#fff0d0cc"); w.addColorStop(.45, "#ffe1bd77"); w.addColorStop(1, "#ffd2b000"); g.fillStyle = w; g.fillRect(-130, -50, 760, 760); const c = new Path2D(); let y = 226; [124, 16, 14, 12, 10, 8].forEach((h, i) => { c.rect(130, y, 240, h); y += h + 5 + i * 1.8; }); g.clip(c); const p = pen(g); p.ell("#ff9d6b", 250, 330, 100, 100); p.ell("#ffb98a", 221, 299, 52, 40, -.5); p.ell("#ff8259", 271, 404, 84, 41); });
      puffs(3, "#ffdccaaa", "#ffc4aeaa", [706, 236, .56, 1500, 330, .66], "#ffffff33"); puffs(6, "#ffe9dc", "#ffc7b4", [330, 330, 1, 980, 166, .8, 1430, 150, .94, 640, 474, .74]);
      long(560, 340, "h0", false, "#f7b8a4", 640, g => { g.bezierCurveTo(130, 560, 220, 690, 340, 610); g.quadraticCurveTo(430, 560, 491, 620); }); long(620, 280, "h1", true, "#f0a69e", 706, g => { g.bezierCurveTo(90, 660, 190, 742, 300, 676); g.quadraticCurveTo(400, 624, 491, 684); });
      long(680, 220, "h2", false, "#e894a0", 770, g => { g.bezierCurveTo(120, 710, 260, 800, 360, 730); g.quadraticCurveTo(440, 690, 491, 740); }); long(760, 140, "h3", true, "#d47d93", 828, g => { g.bezierCurveTo(140, 778, 250, 852, 380, 792); g.quadraticCurveTo(450, 766, 491, 796); });
      [[1236, 268, 1.1], [1278, 242, .78], [1200, 292, .66], [560, 380, .6]].forEach(([x, y, k], i) => art(x - 16 * k, y - 14 * k, 32 * k, 20 * k, "bird", bird, { v: -9 - i, floats: 5 }));
    } else if (sky === "CLOUDY") {
      puffs(3, "#e9eef5", "#d7e0eb", [700, 96, 1.2, 1080, 66, 1.5, 1500, 110, 1.3, 340, 300, 1.2, 860, 330, 1.05, 1320, 360, 1.25, 120, 540, 1.2, 640, 560, 1.1, 1120, 590, 1.2, 1560, 600, 1.1]);
      puffs(6, "#f4f7fa", "#dde5ee", [900, 172, 1.36, 170, 368, 1.3, 1470, 256, 1.4, 560, 412, 1.16, 1060, 470, 1.3, 380, 690, 1.4, 1330, 700, 1.36]); puffs(10, "#ffffff", "#dbe4ee", [1190, 250, 1.1, 700, 640, 1.44, 110, 806, 1.6, 1000, 830, 1.5, 1560, 822, 1.66]);
    } else if (sky === "RAIN") {
      puffs(5, "#33425a", "#2a384e", [60, 64, 1.7, 396, 44, 1.9, 760, 66, 1.6, 1090, 42, 1.95, 1420, 62, 1.7, 1680, 48, 1.8], "#ffffff12"); puffs(10, "#465873", "#384963", [236, 96, 1.35, 930, 98, 1.6, 1540, 90, 1.4], "#ffffff12");
    } else if (sky === "STORM") {
      puffs(6, "#2e315c", "#272a50", [90, 56, 2, 470, 40, 2.2, 860, 60, 1.9, 1220, 38, 2.2, 1600, 56, 2], "#ffffff10"); puffs(12, "#454982", "#383c6e", [300, 74, 1.6, 1080, 84, 1.8], "#ffffff12"); puffs(9, "#383c6e", "#303460", [1500, 520, 1.2, 250, 560, 1], "#ffffff10"); puffs(15, "#5d61a4", "#4b4f8c", [780, 110, 1.36, 1400, 128, 1.24], "#ffffff18"); puffs(10, "#4b4f8c", "#3f4378", [560, 736, 1.34, 1180, 800, 1.5, 60, 812, 1.2], "#ffffff12");
      [[1206, 262, 1.5, .1], [716, 300, .9, -.14], [1420, 610, 1.1, .16]].forEach(([x, y, k, a], i) => art(x - 60 * k, y - 80 * k, 120 * k, 160 * k, "bolt", bolt, { strikes: i, a }));
    } else if (sky === "SNOW") {
      long(600, 300, "h0", false, "#dbe8f6", 690, g => { g.bezierCurveTo(140, 610, 300, 740, 491, 640); });
      for (const [x, y, k] of [[150, 684, 1.2], [206, 690, .84], [96, 694, .8], [640, 712, .7], [690, 714, .94], [1228, 698, 1], [1290, 694, 1.36], [1350, 690, .92], [1530, 678, .8]]) art(x - 40 * k, y - 96 * k, 80 * k, 100 * k, "tree", tree);
      long(680, 220, "h1", true, "#eef5fd", 762, g => { g.bezierCurveTo(130, 800, 300, 690, 491, 736); }); long(740, 170, "h2", false, "#ffffff", 800, g => { g.bezierCurveTo(160, 740, 330, 850, 491, 760); });
    } else if (sky === "NIGHT") {
      art(0, 0, WIDE, TALL, "stars", g => { const p = pen(g); for (const layer of [0, 1]) { const r = rng(55 + layer); for (let i = 0; i < (layer ? 86 : 380); i++) { const q = layer ? r.of(1.4, 2.4) : r.of(.6, 1.4); p.ell(layer ? "#ffffffee" : "#ffffff99", r.to(WIDE), r.to(TALL * .86), q, q); } } for (const [x, y, q] of [[300, 236, 9], [700, 170, 7], [980, 330, 9], [1500, 420, 8], [520, 520, 6], [1180, 560, 7], [140, 470, 7]]) { g.save(); g.translate(x, y); p.fill("#fff3c9", () => { g.moveTo(0, -q); g.quadraticCurveTo(0, 0, q, 0); g.quadraticCurveTo(0, 0, 0, q); g.quadraticCurveTo(0, 0, -q, 0); g.quadraticCurveTo(0, 0, 0, -q); }); g.restore(); } });
      art(1198, 14, 256, 256, "moon", g => { g.translate(128, 128); const m = document.createElement("canvas"); m.width = m.height = 256; const h = m.getContext("2d"); h.translate(128, 128); const q = pen(h); h.scale(1.9, 1.9); q.ell("#ffeab0", 0, 0, 64, 64); h.globalCompositeOperation = "destination-out"; q.ell("#000", 30, -20, 57, 57); pen(g).ell("#fff3c91c", 0, 0, 128, 128); g.drawImage(m, -128 / 1.9, -128 / 1.9, 256 / 1.9, 256 / 1.9); });
      puffs(5, "#33305e", "#2a2750", [200, 650, 1.4, 1180, 690, 1.24], "#ffffff12"); puffs(8, "#3b3669", "#2f2b58", [620, 782, 1.66, 1500, 796, 1.5, 930, 246, .7, 1450, 356, .6], "#ffffff12");
    }
  }

  // ---- realistic: [picture, x, y, width, height over width, strength, turned round, how fast it drifts] ----
  const REAL = {
    CLEAR: [["sky_clear", -20, -176, 1704, 1.8145], ["sun3", 690, 236, 330, .2062, .85, 0, 3], ["sun2", 420, 392, 330, .3173, .9, 0, 3.6], ["sun2", 1236, 520, 300, .3173, .9, 1, 3.4], ["sun1", 820, 372, 390, .525, 1, 0, 6], ["sun2", 40, 560, 430, .3173, 1, 0, 6.4], ["sun0", -120, 236, 470, .5721, 1, 0, 9], ["sun0", 1080, 620, 590, .5721, 1, 1, 10], ["sun1", 470, 706, 480, .525, 1, 1, 10.6]],
    SUNRISE: [["sky_dawn", -20, 0, 1704, 893 / 1704], ["dawnsun", 936, 340, 420, 1], ["dawn3", 690, 116, 520, .2197, .9, 0, 3], ["dawn3", 120, 300, 430, .2197, .85, 1, 3.4], ["dawn2", 700, 430, 190, .5152, .95, 0, 4], ["ridge0", -60, 648, 1790, .115], ["dawn4", -120, 676, 1060, .13, .8, 0, 0, 14], ["dawn4", 780, 690, 1060, .13, .8, 1, 0, -14], ["dawn1", 1180, 214, 400, .4938, 1, 0, 6], ["dawn2", 130, 470, 260, .5152, 1, 1, 6.6], ["ridge1", -60, 716, 1790, .11, 1, 1], ["dawn0", -110, 196, 520, .4909, 1, 0, 9], ["ridge2", -70, 778, 1810, .115]],
    SUNSET: [["sky_gold", -20, 0, 1704, 1290 / 1704], ["goldsun", 1000, 356, 330, .9722], ["gold0", 60, 250, 700, .0955, 1, 0, 3], ["gold3", 900, 196, 600, .0896, 1, 0, 3.4], ["gold3", 1180, 520, 420, .0896, 1, 1, 3.8], ["hill0", -40, 636, 1744, .16], ["gold1", 1210, 268, 430, .263, 1, 0, 6], ["gold2", 360, 420, 470, .1565, 1, 0, 6.6], ["gold1", -70, 470, 330, .263, 1, 1, 7], ["hill1", -50, 634, 1764, .155], ["bird0", 936, 330, 36, .6167, 1, 0, -9], ["bird1", 896, 356, 28, .6167, 1, 0, -9], ["bird2", 866, 340, 23, .6167, 1, 0, -9], ["hill2", -60, 730, 1784, .16, 1, 1]],
    CLOUDY: [["sky_cloud", -20, -520, 1704, 1.8145], ["cloud4", 860, 420, 620, .1788, .9, 0, 3], ["cloud1", 1200, 470, 430, .5458, .95, 0, 6], ["cloud2", 150, 560, 440, .3979, .95, 0, 6.6], ["cloud3", 700, 690, 560, .3667, 1, 0, 9], ["cloud0", -150, 690, 520, .5106, 1, 0, 10]],
    RAIN: [["sky_rain", -20, -40, 1704, 1100 / 1704], ["rainfar", -80, -400, 1824, .3768, 1, 0, 0, 24], ["rain0", -130, -470, 1924, .377, 1, 0, 0, -36]],
    STORM: [["sky_storm", -20, 0, 1704, 893 / 1704], ["stormfar", -80, -420, 1824, .4, 1, 0, 0, 24], ["BOLT"], ["storm0", -130, -500, 1924, .4007, 1, 0, 0, -36], ["storm1", -130, -500, 1924, .4007, 1, 0, 0, -36, "lit"]],
    SNOW: [["sky_snow", -20, 0, 1704, 893 / 1704], ["snowfar", 330, 566, 1010, .4817], ["snow0", -80, 424, 1824, .4819]],
    NIGHT: [["sky_night", -20, 0, 568, 1.8145], ["sky_night", 548, 0, 568, 1.8145, 1, 1], ["sky_night", 1116, 0, 568, 1.8145], ["moon", 1220, 66, 170, 1.0571], ["night0", 640, 206, 560, .1313, .95, 0, 3], ["night2", 1160, 420, 460, .1083, 1, 0, 3.6], ["night1", 90, 330, 400, .2795, 1, 0, 6], ["night2", 700, 566, 500, .1083, 1, 1, 6.6], ["night0", 1000, 716, 700, .1313, 1, 0, 9], ["night0", -60, 690, 620, .1313, 1, 1, 9.6]]
  };

  /** What falls: [x, y, length, width, strength, how far off, speed] for each, the way GlassCast has it. */
  function field(kind, real) {
    const r = rng(77), wide = WIDE - SPARE * 2, share = wide / 411, out = [], add = (n, f) => { for (let i = 0; i < Math.round(n * share); i++) out.push({ x: r.of(-30, wide + 30), y: r.to(TALL), p: r.to(TAU), ...f() }); };
    const rain = (n, near, v0, v1, l0, l1, w, a) => add(n, () => ({ near, v: r.of(v0, v1), l: r.of(l0, l1), w, a })), snow = (n, near, v0, v1, w0, w1, a) => add(n, () => ({ near, v: r.of(v0, v1), l: 0, w: r.of(w0, w1), a }));
    if (kind === "rain") real ? (rain(66, 0, 430, 540, 9, 15, 1.1, .26), rain(38, 1, 640, 780, 18, 28, 1.7, .42), rain(15, 2, 900, 1080, 32, 48, 2.6, .58)) : (rain(52, 0, 230, 280, 12, 12, 1.6, .4), rain(34, 1, 330, 390, 19, 19, 2.3, .6), rain(18, 2, 450, 520, 27, 27, 3.2, .8));
    if (kind === "snow") real ? (snow(120, 0, 13, 22, .9, 1.7, .85), snow(52, 1, 24, 36, 1.7, 3, .95), snow(13, 2, 42, 58, 4, 8, .72)) : (snow(80, 0, 13, 20, 1.2, 2, 1), snow(20, 1, 20, 28, 2.4, 3.6, .9), snow(9, 2, 32, 42, 4, 6.4, .94));
    if (kind === "stars") add(26, () => ({ near: 0, v: 0, l: 0, w: r.of(1.1, 2.3), a: r.of(.5, 1), beat: r.of(.5, 1.5) }));
    return out;
  }
  return { WIDE, TALL, SPARE, GROUND, FALLS, REAL, drawn, field, rng };
})();
