// The string of molten glass on the first screen. Three drops of it are the
// apps, and they're soft: pull one and the others follow, pull too far and the
// glass between them gives way, let go and it runs together again. Pressing one
// lets it grow until it's the page of that app.
//
// It lies over the page, which is drawn once, under the words, and only again when
// the window changes. The glass is drawn with WebGL, and bends that picture. Every
// drop and every thread between two of them is a distance, and melting them
// together is adding those up softly.
(() => {
  const root = document.documentElement, hero = document.querySelector(".hero"), canvas = hero && hero.querySelector(".glass"), under = hero && hero.querySelector(".page");
  if (!canvas || !under) return;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  // Without it there's a picture of the glass instead, and plain links.
  if (!gl) { root.classList.add("plain"); return; }
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  const BIG = 5, LOOSE = 6, MOST = BIG + LOOSE, BELOW = 290;

  const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D page;                          // what's behind the glass, and where that ends
    uniform vec2 size, wave; uniform float dpr, tall, K, foot, flood, who;
    uniform vec4 N[${MOST}];                         // where a drop is, how big, and how much color is in it
    uniform vec3 C0[${MOST}], C1[${MOST}], M[${BIG}]; // its colors, top and foot, and how it's stretched
    uniform vec4 A[${BIG - 1}], B[${BIG - 1}], D[${BIG - 1}]; // the threads: ends; sag and widths; where it has come apart, and how it melts in
    uniform vec3 field_;

    float melt(float a, float b, float k) { k *= 1.5; float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * h * k / 6.; }

    float field(vec2 p) {
      vec2 q = p - N[0].xy; float d = length(q) - N[0].z;
      for (int i = 1; i < ${BIG}; i++) {
        vec4 e = A[i - 1], b = B[i - 1], g = D[i - 1]; vec2 v = e.zw - e.xy;
        float t = clamp(dot(p - e.xy, v) / dot(v, v), 0., 1.); if (t > g.y && t < g.z) t = t < g.x ? g.y : g.z;
        float l = length(v); vec2 c = e.xy + v * t + vec2(-v.y, v.x) / l * (v.x / l) * b.x * 4. * t * (1. - t);   // it sags to the side of it that's down
        float s = t < g.x ? (g.x - t) / g.x : (t - g.x) / (1. - g.x), w = b.z + ((t < g.x ? b.y : b.w) - b.z) * pow(s, 1.9);
        d = melt(d, (length(p - c) - w) * .94, g.w);
        q = p - N[i].xy; vec3 m = M[i]; q = vec2(m.x * q.x + m.y * q.y, m.y * q.x + m.z * q.y); d = melt(d, length(q) - N[i].z, g.w);
      }
      for (int i = ${BIG}; i < ${MOST}; i++) if (N[i].z > 0.) d = melt(d, length(p - N[i].xy) - N[i].z, 9. * K);
      return d;
    }

    // Under its foot the page runs down in drips, longer or shorter as it's pulled along.
    vec4 see(vec2 p) {
      if (p.y > foot) p.y = foot + (p.y - foot) / (1. + wave.x * (.75 + .25 * sin(p.x * .021 + wave.y)));
      return texture2D(page, p / size);
    }

    vec4 lay(vec3 c, float a, vec4 on) { return vec4(c * a, a) + on * (1. - a); }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / dpr; vec4 back = see(p); float d = field(p), low = step(foot - 1., p.y), there = mix(1., back.a, low);
      // Only the drips are drawn here as well as the glass: the rest of the page is under this, and the words are in between.
      vec4 all_ = vec4(back.rgb, 1.) * back.a * low;
      if (d < 64. * K) {
        vec3 col = vec3(0.); float all = 1e-6, much = 0., big = 0., mine = 0.;
        for (int i = 0; i < ${MOST}; i++) {
          vec4 n = N[i]; if (n.z <= 0.) continue; float w = exp(-max(length(p - n.xy) - n.z - d, 0.) / (27. * K));
          float s = clamp(.5 + ((p.x - n.x) * .18 + (p.y - n.y) * .98) / (n.z * 2.05), 0., 1.); s = s * s * (3. - 2. * s) * .55 + s * .45;
          col += w * mix(C0[i], C1[i], s); much += w * n.w; big += w * min(n.z, 140. * K); all += w; if (float(i) == who) mine += w;
        }
        col /= all; much /= all; big /= all; mine = flood * mine / all; float cov = clamp(.5 - d * dpr, 0., 1.);
        if (cov < 1.) {
          // Its shadow, and a little of its light on the page.
          all_ = lay(vec3(.031, .020, .086), there * .27 * (1. - smoothstep(-18. * K, 28. * K, field(p - vec2(4., 13.) * K))) * (1. - flood), all_);
          all_ = lay(col, there * much * .15 * (1. - smoothstep(-34. * K, 56. * K, field(p - vec2(9., 34.) * K))) * (1. - flood), all_);
        }
        if (cov > 0.) {
          float h = 7. * K; vec2 g = vec2(field(p + vec2(h, 0.)) - field(p - vec2(h, 0.)), field(p + vec2(0., h)) - field(p - vec2(0., h))) / (2. * h);
          float l = length(g) + 1e-4; vec2 n = g / l * clamp(l / .55, 0., 1.); float e = max(-d, 0.), band = 56. * K;
          vec2 off = n * 66. * K * pow(1. - clamp(e / band, 0., 1.), 2.2);
          vec3 o = vec3(see(p - off * .85).r, see(p - off).g, see(p - off * 1.15).b) * 1.7;
          float thick = clamp(e / max(big * .5, 8. * K), 0., 1.), a = mix(much * (.86 + .14 * pow(thick, .75)), 1., mine);
          o = mix(o, mix(col, field_, mine), a);
          float up = clamp(-(n.x * .6 + n.y * .8), 0., 1.), dn = clamp(n.x * .6 + n.y * .8, 0., 1.), v = 1. - clamp(e / (band * .62), 0., 1.), q = (e - 1.6 * K) / (1.5 * K);
          float lit = v * v * .31 * (pow(up, 1.3) + .05) + exp(-q * q) * .40 * (pow(up, 1.6) + .35 * dn * dn * dn + .06); o = mix(o, vec3(1.), clamp(lit, 0., .96) * (1. - mine));
          float k = 1. - clamp(e / (band * .9), 0., 1.); o *= 1. - k * k * dn * .16 * (1. - mine);
          all_ = lay(o + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .008, cov, all_);
        }
      }
      gl_FragColor = all_;
    }`;

  function compile(type, source) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  let program, at = {};
  try {
    program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (e) { console.warn("The glass can't be drawn here.", e); root.classList.add("plain"); return; }
  gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  const u = name => name in at ? at[name] : (at[name] = gl.getUniformLocation(program, name));
  const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  // ------------------------------------------------------------- the strand

  const COLORS = [["#c68bfa", "#8a3fd6", .55], ["#fba63e", "#ec6936", .9], ["#d7a2fa", "#983ad3", .9], ["#7ac5fe", "#0760d5", .9], ["#e6d6ff", "#a98df0", .78]].map(([a, b, c]) => [rgb(a), rgb(b), c]);
  // The threads: how thin in the middle, how far they sag, where the middle is, and how readily they melt in.
  const NECKS = [[4.6, 26, .5, 66], [5.2, 18, .5, 70], [5.2, 20, .5, 70], [2.4, 13, .56, 24]];
  const drops = COLORS.map((c, i) => ({ i, x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, r: 0, R: 0, grow: 0, over: 0, seed: i * 1.7 }));
  const necks = NECKS.map((n, i) => ({ a: drops[i], b: drops[i + 1], n, rest: 1, whole: true, gap: 0, vg: 0 }));
  const loose = [];
  let W = 0, H = 0, K = 1, dpr = 1, foot = 0, first = true, painted = "";

  // Where everything hangs, in the design's own units: 1500 across on a wide screen, 390 on a narrow one.
  function place() {
    const box = hero.getBoundingClientRect(), under_ = el => hero.querySelector(el).getBoundingClientRect().bottom - box.top; W = box.width; foot = box.height; H = foot + BELOW; const wide = W / foot > .98, room = foot - under_(".lede"); let P;
    if (wide) {
      // As big as there's room for: under the line on the left, and under the title in the middle.
      K = Math.min(W / 1500, room / 318, (foot - under_("h1")) / 478); const x = v => W / 2 + (v - 760) * K * Math.min(1.35, W / (1500 * K)), y = v => foot - (590 - v) * K;
      P = [[26 * K, y(424), 138], [x(520), y(372), 112], [x(838), y(268), 140], [x(1156), y(368), 118], [x(1396), y(262), 27]];
    } else {
      const k = Math.min(W / 390, room / 418, 1.9), x = v => W / 2 + (v - 195) * k * Math.min(1.3, W / (390 * k)), y = v => foot - v * k; K = k * .55;
      P = [[-14 * k, y(384), 84], [x(112), y(322), 116], [x(268), y(228), 146], [x(118), y(112), 122], [x(292), y(44), 27]];
    }
    P.forEach(([x, y, r], i) => { const d = drops[i]; d.hx = x; d.hy = y; d.R = r * K; if (first || still.matches || !document.fonts || document.fonts.status !== "loaded") { d.x = x; d.y = y; d.r = d.R; } });
    for (const n of necks) n.rest = Math.hypot(n.b.hx - n.a.hx, n.b.hy - n.a.hy);
    first = false; hero.classList.toggle("tall", !wide);
    const least = Math.min(devicePixelRatio || 1, 2); dpr = Math.max(.6, Math.min(least, Math.sqrt(best / (W * H))));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.height = H + "px"; gl.viewport(0, 0, canvas.width, canvas.height);
    if (painted !== `${W} ${H} ${K}`) { painted = `${W} ${H} ${K}`; paint(wide, least); }
  }

  function cookie(c, x, y, r, n, amp, turn) { c.beginPath(); for (let i = 0; i <= 240; i++) { const t = i / 240 * Math.PI * 2, R = r * (1 + amp * Math.cos(n * (t - turn))); c.lineTo(x + R * Math.cos(t), y + R * Math.sin(t)); } c.closePath(); c.fill(); }

  /** What's behind it: flat pieces, tone on tone, leaning to the color of the app that's near. */
  function paint(wide, dpr) {
    const b = under; b.width = Math.round(W * dpr); b.height = Math.round(H * dpr); b.style.height = H + "px"; b.style.clipPath = `inset(0 0 ${BELOW}px 0)`; const c = b.getContext("2d"); c.scale(dpr, dpr);
    // All of it ends in drips.
    const hang = window.makerDrips(W, 23); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); window.makerMelt({ L: (x, y) => c.lineTo(x, y), C: (...v) => c.bezierCurveTo(...v) }, hang, foot, W, 0); c.closePath();
    for (const [x, y, r] of window.makerLoose(hang, foot, 0)) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); } c.clip();
    const g = c.createLinearGradient(0, 0, W * .95, foot * .55); g.addColorStop(0, "#2c1650"); g.addColorStop(1, "#15153a"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const big = wide ? Math.max(W / 1500, foot / 900) : W / 390 * .62;
    const at = wide
      ? [["#3d2070", .20, .16, 395, 9, .05, .2], ["#4f2b8c", .175, .08, 225, 7, .06, .6], ["#3a1f66", .37, .93, 280, 8, .055, .4], ["#4a2a8e", .61, .36, 300, 8, .055, .3], ["#5c38a8", .60, .28, 178, 7, .06, .1], ["#272868", .87, .86, 360, 9, .05, .1], ["#31388f", .90, .95, 218, 7, .06, .5], ["#262c70", .945, .20, 235, 8, .055, .8], ["#372470", .59, 1.02, 200, 7, .06, .2]]
      : [["#3d2070", .20, .12, 395, 9, .05, .2], ["#4f2b8c", .10, .05, 225, 7, .06, .6], ["#4a2a8e", .92, .47, 330, 8, .055, .3], ["#5c38a8", .99, .43, 190, 7, .06, .1], ["#3a1f66", .10, .66, 250, 8, .055, .4], ["#272868", .74, .98, 380, 9, .05, .1], ["#31388f", .90, 1.0, 218, 7, .06, .5]];
    for (const [f, x, y, r, n, a, t] of at) { c.fillStyle = f; cookie(c, x * W, y * foot, r * big, n, a, t); }
    // A few beads that have come off it already.
    const near = wide ? [[1, 176, -62, 7.5], [1, 150, -88, 3.8], [1, 186, 74, 5.5], [3, -152, 66, 6.5], [3, -128, 96, 3.4], [2, 160, -96, 4.5], [3, 176, 60, 5.5], [3, 192, 28, 3], [1, -128, -84, 5.5], [4, 62, -62, 7], [4, 82, -88, 3.6]] : [[1, 128, -112, 8], [1, 160, -88, 4], [2, -176, 60, 7], [3, 160, 8, 6], [3, 190, -20, 3.5], [2, 96, 176, 6]];
    for (const [i, x, y, r] of near) bead(c, drops[i].hx + x * K, drops[i].hy + y * K, Math.max(2.2, r * K));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
  }
  function bead(c, x, y, r) {
    c.save(); c.shadowColor = "rgba(8,5,22,.5)"; c.shadowBlur = r * 1.6 * dpr; c.shadowOffsetY = r * .6 * dpr; const g = c.createLinearGradient(x - r * .6, y - r * .8, x + r * .6, y + r * .8); g.addColorStop(0, "#a48bd8"); g.addColorStop(.5, "#6d58a8"); g.addColorStop(1, "#7a64b8"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
  }

  // --------------------------------------------------------------- moving it

  let held = null, going = false, seen = true, last = 0, time = 0, best = 3.4e6, flood = null, sway = 0, vsway = 0, sleepy = 0, slow = 0, frames = 0;

  function step(dt) {
    time += dt; const calm = still.matches; vsway += (-90 * sway - 9 * vsway) * dt; sway += vsway * dt;
    for (const d of drops) {
      const s = d.seed, hx = d.hx + (calm ? 0 : Math.sin(time * .55 + s) * 5 * K), hy = d.hy + (calm ? 0 : Math.sin(time * .74 + s * 2.1) * 8 * K);
      let ax, ay;
      if (held && held.d === d) { ax = 620 * (held.x - d.x) - 40 * d.vx; ay = 620 * (held.y - d.y) - 40 * d.vy; }
      else {
        const k = d.i === 0 ? 90 : 52, c = d.i === 0 ? 12 : 5.4; ax = -k * (d.x - hx) - c * d.vx; ay = -k * (d.y - hy) - c * d.vy;
        for (const n of necks) if (n.whole && (n.a === d || n.b === d)) { const o = n.a === d ? n.b : n.a, pull = d.i === 4 ? 60 : 30; ax += pull * ((o.x - o.hx) - (d.x - d.hx)); ay += pull * ((o.y - o.hy) - (d.y - d.hy)); }
      }
      d.vx += ax * dt; d.vy += ay * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const want = d.R * (1 + .05 * d.over + (held && held.d === d ? .05 : 0)); d.grow += ((want - d.r) * 210 - d.grow * 15) * dt; d.r = Math.max(1, d.r + d.grow * dt);
    }
    for (const n of necks) {
      const far = Math.hypot(n.b.x - n.a.x, n.b.y - n.a.y);
      if (n.whole && (far > n.rest + 330 * K || far > n.rest * 2.1)) snap(n);
      else if (!n.whole && far < n.rest * 1.16 && n.gap > .6) { n.whole = true; n.a.grow += 26 * K; n.b.grow += 26 * K; }
      n.vg += ((n.whole ? 0 : 1) - n.gap) * 150 * dt - n.vg * 19 * dt; n.gap = clamp(n.gap + n.vg * dt, 0, 1);
    }
    for (let i = loose.length - 1; i >= 0; i--) { const l = loose[i]; l.age += dt; l.vy += 520 * K * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.r = l.R * (1 - smooth(.5, 1.1, l.age)); if (l.age > 1.1) loose.splice(i, 1); }
    if (flood) { flood.t += dt / .52; const t = clamp(flood.t, 0, 1), f = t * t * (3 - 2 * t); flood.d.r = mix(flood.r, flood.R, f * f); flood.f = smooth(.12, .72, t); if (flood.t >= 1) arrive(); }
  }

  function snap(n) {
    n.whole = false; n.vg = 2; const [wm, sag] = n.n, c = n.a.i > 1 ? n.a.i : n.b.i;
    for (const t of [.36, .5, .66]) if (loose.length < LOOSE) loose.push({ c: t < .5 ? n.a.i : n.b.i, x: mix(n.a.x, n.b.x, t), y: mix(n.a.y, n.b.y, t) + sag * K * 4 * t * (1 - t), vx: (n.a.vx + n.b.vx) * .16 + (t - .5) * 260 * K, vy: -90 * K, R: (4 + 5 * Math.random()) * K, r: 0, age: 0 });
    for (const d of [n.a, n.b]) d.grow += 40 * K;
  }

  // -------------------------------------------------------------- drawing it

  const N = new Float32Array(MOST * 4), C0 = new Float32Array(MOST * 3), C1 = new Float32Array(MOST * 3), M = new Float32Array(BIG * 3), A = new Float32Array((BIG - 1) * 4), B = new Float32Array((BIG - 1) * 4), D = new Float32Array((BIG - 1) * 4);
  const parts = [...hero.querySelectorAll("[data-drop]")].map(el => ({ el, d: drops[+el.dataset.drop], face: el.querySelector("svg"), r: 0 }));

  function draw() {
    N.fill(0);
    drops.forEach((d, i) => {
      N.set([d.x, d.y, d.r, COLORS[i][2]], i * 4); C0.set(COLORS[i][0], i * 3); C1.set(COLORS[i][1], i * 3);
      const v = Math.hypot(d.vx, d.vy), s = 1 + Math.min(.17, v / (5200 * K)), cx = v > 1 ? d.vx / v : 1, cy = v > 1 ? d.vy / v : 0; d.s = [s, cx, cy];
      const p = 1 / s, q = s; M.set([cx * cx * p + cy * cy * q, cx * cy * (p - q), cy * cy * p + cx * cx * q], i * 3);
    });
    loose.forEach((l, i) => { N.set([l.x, l.y, l.r, .8], (BIG + i) * 4); C0.set(COLORS[l.c][0], (BIG + i) * 3); C1.set(COLORS[l.c][1], (BIG + i) * 3); });
    necks.forEach((n, i) => {
      const a = n.a, b = n.b, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, ra = Math.min(a.R, 130 * K), rb = b.R, [wm, sag, mid, k] = n.n, thin = Math.pow(n.rest / Math.max(l, n.rest * .7), 1.5);
      A.set([a.x + ux * (a.R - ra * .22), a.y + uy * (a.R - ra * .22), b.x - ux * rb * .78, b.y - uy * rb * .78], i * 4);
      B.set([sag * K * Math.min(1.6, thin), ra * .2, Math.max(.8, wm * K * thin), rb * .2], i * 4);
      D.set([mid, mid * (1 - n.gap), mid + (1 - mid) * n.gap, k * K * Math.min(1.1, Math.sqrt(thin))], i * 4);
    });
    gl.uniform2f(u("size"), W, H); gl.uniform1f(u("dpr"), dpr); gl.uniform1f(u("tall"), canvas.height); gl.uniform1f(u("K"), K); gl.uniform1f(u("foot"), foot); gl.uniform2f(u("wave"), clamp(sway, -.45, 1.1), time * 1.3); gl.uniform1i(u("page"), 0);
    gl.uniform1f(u("flood"), flood ? flood.f : 0); gl.uniform1f(u("who"), flood ? flood.d.i : -1); gl.uniform3fv(u("field_"), flood ? flood.color : [0, 0, 0]);
    gl.uniform4fv(u("N"), N); gl.uniform3fv(u("C0"), C0); gl.uniform3fv(u("C1"), C1); gl.uniform3fv(u("M"), M); gl.uniform4fv(u("A"), A); gl.uniform4fv(u("B"), B); gl.uniform4fv(u("D"), D);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // The links lie on their drops, and their glyphs give with them.
    for (const p of parts) {
      const d = p.d, r = d.R; if (p.r !== r) { p.r = r; p.el.style.width = p.el.style.height = r * 2 + "px"; }
      p.el.style.transform = `translate(${(d.x - r).toFixed(2)}px, ${(d.y - r).toFixed(2)}px)`;
      if (p.face) { const [s, x, y] = d.s, q = 1 / s, z = d.r / r * (flood && flood.d === d ? 1 - .45 * flood.f : 1); p.face.style.opacity = flood ? flood.d === d ? 1 - smooth(.15, .6, flood.t) : 1 - smooth(0, .22, flood.t) : ""; p.face.style.transform = `matrix(${(x * x * s + y * y * q) * z}, ${x * y * (s - q) * z}, ${x * y * (s - q) * z}, ${(y * y * s + x * x * q) * z}, 0, 0)`; }
    }
  }

  function awake() { let e = Math.abs(vsway) * 40 * K; for (const d of drops) e = Math.max(e, Math.hypot(d.vx, d.vy), Math.abs(d.grow) * 3); return held || flood || loose.length || e > 26 * K; }

  function frame(now) {
    if (!seen || document.hidden) { going = false; return; }
    const gap = last ? now - last : 16; const busy = awake();
    // Nobody's touching it: half as many frames do for how slowly it moves then.
    if (!busy && gap < 30) return requestAnimationFrame(frame);
    last = now; let dt = Math.min(gap / 1000, .05); while (dt > 0) { step(Math.min(dt, 1 / 120)); dt -= 1 / 120; }
    if (busy && gap < 200) { frames++; slow += gap; if (frames === 40) { if (slow / 40 > 24 && best > 7e5) { best = Math.max(7e5, W * H * dpr * dpr * .6); place(); } frames = slow = 0; } }
    draw(); if (still.matches && !busy) { going = false; return; } requestAnimationFrame(frame);
  }
  function go() { if (going) return; going = true; last = 0; requestAnimationFrame(frame); }

  // ------------------------------------------------------------- touching it

  const spot = e => { const b = hero.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  for (const p of parts) {
    const el = p.el; let from = null, moved = false;
    el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { p.d.over = 1; go(); } }); el.addEventListener("pointerleave", () => { p.d.over = 0; go(); });
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) p.d.over = 1; go(); }); el.addEventListener("blur", () => { p.d.over = 0; go(); });
    el.addEventListener("dragstart", e => e.preventDefault());
    el.addEventListener("pointerdown", e => { if (e.button) return; const [x, y] = spot(e); from = { x, y, ox: p.d.x - x, oy: p.d.y - y }; moved = false; el.setPointerCapture(e.pointerId); held = { d: p.d, x: p.d.x, y: p.d.y }; el.classList.add("held"); go(); });
    el.addEventListener("pointermove", e => { if (!from) return; const [x, y] = spot(e); if (Math.hypot(x - from.x, y - from.y) > 7) { if (!moved) { moved = true; hero.classList.add("pulled"); } } held = { d: p.d, x: x + from.ox, y: Math.min(foot + 60, y + from.oy) }; });
    const let_ = () => { if (!from) return; from = null; held = null; el.classList.remove("held"); go(); };
    el.addEventListener("pointerup", let_); el.addEventListener("pointercancel", let_); el.addEventListener("lostpointercapture", let_);
    el.addEventListener("click", e => {
      if (moved) { moved = false; e.preventDefault(); return; }
      if (!el.hash || still.matches || e.metaKey || e.ctrlKey || e.shiftKey) return; const to = document.querySelector(el.hash); if (!to) return; e.preventDefault();
      const d = p.d, R = Math.max(...[[0, 0], [W, 0], [0, foot], [W, foot]].map(([x, y]) => Math.hypot(x - d.x, y - d.y))) + 90 * K;
      flood = { d, to, hash: el.hash, r: d.r, R, t: 0, f: 0, color: rgb(getComputedStyle(to).getPropertyValue("--field").trim()) }; el.classList.add("going"); hero.classList.add("flooding"); go();
    });
  }
  function arrive() {
    const { to, hash } = flood; to.classList.add("arrived"); setTimeout(() => to.classList.remove("arrived"), 900);
    window.scrollTo({ top: to.getBoundingClientRect().top + scrollY + (parseFloat(getComputedStyle(to).getPropertyValue("--skip")) || 0), behavior: "instant" }); history.pushState(null, "", hash); const h = to.querySelector("h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    flood = null; hero.classList.remove("flooding"); for (const p of parts) p.el.classList.remove("going"); for (const d of drops) { d.r = d.R; d.grow = 0; }
  }

  // Scrolling shakes it.
  let was = scrollY; addEventListener("scroll", () => { const v = clamp(scrollY - was, -90, 90); was = scrollY; if (!seen || still.matches) return; vsway += v * .05; for (const d of drops) if (d.i) d.vy -= v * 2.2 * K * (d.i === 4 ? 1.8 : 1); go(); }, { passive: true });

  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) go(); });
  let sized = 0; new ResizeObserver(() => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => { place(); draw(); go(); }); }).observe(hero);
  // The browser can take the drawing away, on a phone that's short of memory for one: the picture and the plain links do until it's back.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); seen = false; root.classList.replace("glassy", "plain"); });
  canvas.addEventListener("webglcontextrestored", () => { let when = 0; try { when = +sessionStorage.getItem("maker-back") || 0; sessionStorage.setItem("maker-back", Date.now()); } catch (e) { return; } if (Date.now() - when > 60000) location.reload(); });
  place(); draw(); root.classList.add("glassy"); go();
  if (document.fonts) document.fonts.ready.then(() => { place(); draw(); go(); });
  // For looking at it from outside, a step at a time.
  window.makerStrand = { drops, necks, step, draw, hold(i, x, y) { held = i === null ? null : { d: drops[i], x, y }; }, get size() { return [W, foot, K]; } };
})();
