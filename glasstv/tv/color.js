// Material Glass's colors, the app's own sums (MaterialTones.kt): a hue moved to
// fixed lightnesses. Colors are [r, g, b], 0 to 1.
const Tone = (() => {
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const enc = v => { const k = Math.min(1, Math.max(0, v)); return k <= .0031308 ? 12.92 * k : 1.055 * k ** (1 / 2.4) - .055; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const css = (c, a = 1) => `rgba(${c.map(v => Math.round(v * 255)).join(",")},${a})`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function lch(c) {
    const [r, g, b] = c.map(lin);
    const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
    const A = 500 * (x - y), B = 200 * (y - z);
    return [Math.hypot(A, B), Math.atan2(B, A), 116 * y - 16];
  }
  function tone(hue, chroma, t) {
    for (let c = chroma; ; c = Math.max(0, c - 1.5)) {
      const fy = (t + 16) / 116, fx = fy + c * Math.cos(hue) / 500, fz = fy - c * Math.sin(hue) / 200;
      const inv = v => v > .206893 ? v * v * v : (v - 16 / 116) / 7.787;
      const x = .95047 * inv(fx), y = inv(fy), z = 1.08883 * inv(fz);
      const r = 3.2406 * x - 1.5372 * y - .4986 * z, g = -.9689 * x + 1.8758 * y + .0415 * z, b = .0557 * x - .204 * y + 1.057 * z;
      if ((Math.min(r, g, b) > -.002 && Math.max(r, g, b) < 1.002) || c <= 0) return [enc(r), enc(g), enc(b)];
    }
  }
  const FULL = 36, accent = own => Math.min(own * 1.6, FULL);
  // The glass and the type.
  function pieces(h, c, dark) {
    const t = (v, most = FULL) => tone(h, Math.min(c, most), v);
    return !dark
      ? { dark, primary: t(40), onPrimary: [1, 1, 1], container: t(85, 20), onContainer: t(16, 22), button: t(85, 20), chip: t(77, 29), ink: t(10, 4), quiet: t(30, 8), line: t(74, 13) }
      : { dark, primary: t(80), onPrimary: t(16, 22), container: t(31, 28), onContainer: t(95, 8), button: t(27, 22), chip: t(27, 22), ink: t(92, 4), quiet: t(80, 8), line: t(36, 11) };
  }
  // A page in the colors of a picture: its accent, and the color it ends in.
  function page(accentHex, footHex, dark) {
    const [own, hue] = lch(hex(accentHex)), chroma = accent(own);
    const [footOwn, fh] = lch(hex(footHex)), ph = footOwn < 4 ? hue : fh;
    const p = (t, c, most) => tone(ph, Math.min(Math.max(c, Math.min(4, most)), most), t);
    const t = (v, most) => tone(hue, Math.min(chroma, most), v);
    const own_ = pieces(hue, chroma, dark), flip = pieces(hue, chroma, !dark);
    const base = dark
      ? { ground: p(7.5, footOwn, 9), wash: p(17, footOwn * 1.2, 17), low: p(12.5, footOwn, 11), card: t(24.5, 16.5) }
      : { ground: p(95, footOwn, 8), wash: p(85, footOwn * 1.3, 17), low: p(90.5, footOwn, 11), card: t(84.5, 19) };
    // The drop the remote is on: the lightest thing on a dark page, and the deepest on a light one.
    const drop = dark ? tone(ph, Math.min(Math.max(footOwn, 4), 7), 95) : tone(ph, Math.min(Math.max(footOwn, 10), 30), 22);
    const dropInk = dark ? tone(ph, 16, 13) : tone(ph, 5, 98);
    // The bar is the page's inverse, and takes the page's hue more than the picture's.
    const bar = dark ? tone(ph, Math.min(Math.max(footOwn, 6), 14), 84) : tone(ph, Math.min(Math.max(footOwn, 8), 20), 27);
    const barInk = dark ? tone(ph, 14, 14) : tone(ph, 6, 96);
    return { ...own_, ...base, flip, drop, dropInk, bar, barInk, hue, chroma };
  }
  const cardOf = (c, dark) => { const [own, h] = lch(hex(c)); return tone(h, Math.min(accent(own), dark ? 17 : 19), dark ? 21 : 86); };
  return { hex, css, mix, lch, tone, page, cardOf, pieces, accent };
})();
