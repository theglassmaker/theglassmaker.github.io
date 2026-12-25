// The piece of glass in the hero is GlassBook's mark: a book with headphones
// on. It bends what's behind it with the same sums the app uses, here as a
// small WebGL picture that follows a finger.
//
// Two pictures go into it. One is the page behind it, drawn once into a
// texture and again whenever the page changes shape. The other is the mark
// itself: for each point, how far in from its edge it is, and which way that
// edge faces.
(() => {
  const root = document.documentElement;
  const hero = document.querySelector(".hero"), canvas = hero && hero.querySelector(".lens"), grip = hero && hero.querySelector(".lens-grip");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D scene, mark;
    uniform vec2 size;      // the scene, in CSS px
    uniform vec2 origin;    // this picture's top left corner in it
    uniform vec2 center;    // the glass
    uniform vec4 fwd, back; // how it leans and stretches when it's moved, and the way back
    uniform float w, dpr, height;

    // In the mark's picture it's 400 wide with 40 of room, out of 480 by 417,
    // and the third number runs from 30 outside its edge to 30 inside.
    vec4 at(vec2 q) { return texture2D(mark, (q / w * 400. + vec2(240., 208.5)) / vec2(480., 417.)); }
    float deep(vec4 m) { return (m.b * 2. - 1.) * .075 * w; }
    vec3 see(vec2 p) { return texture2D(scene, clamp(p / size, .001, .999)).rgb; }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, height - gl_FragCoord.y) / dpr + origin;
      vec2 d = p - center;
      vec2 q = vec2(dot(back.xy, d), dot(back.zw, d));
      vec4 m = at(q);
      float e = deep(m);
      vec2 n = m.rg * 2. - 1.;
      n = vec2(dot(fwd.xy, n), dot(fwd.zw, n));

      // Its shadow: soft, below it, and only just there.
      float shade = .15 * smoothstep(-.066 * w, .05 * w, deep(at(q - vec2(0., .042 * w))));

      // Clear in the middle, and bent more and more toward the edge, red and
      // blue not quite as far as each other.
      float u = clamp(e / (.072 * w), 0., 1.), f = pow(1. - u, 2.3) * .092 * w;
      vec3 c = vec3(see(p - n * f * .965).r, see(p - n * f).g, see(p - n * f * 1.035).b);
      c = mix(c, vec3(1.), mix(.30, .15, u * u * (3. - 2. * u)));
      float v = clamp(e / (.04 * w), 0., 1.);
      c = mix(c, vec3(1.), pow(1. - v, 2.) * .46 * clamp(-(n.x * .55 + n.y * .83), 0., 1.));

      float a = clamp(e * dpr / 1.2 + .5, 0., 1.);
      gl_FragColor = vec4(c * a + vec3(.05, .14, .13) * shade * (1. - a), a + shade * (1. - a));
    }`;

  function compile(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  const at = {};
  for (const name of ["scene", "mark", "size", "origin", "center", "fwd", "back", "w", "dpr", "height"]) at[name] = gl.getUniformLocation(program, name);
  const texture = (unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  texture(1);
  texture(0);
  gl.uniform1i(at.scene, 0);
  gl.uniform1i(at.mark, 1);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

  // ---- the page, as a picture ----
  let W = 0, H = 0;
  const symbol = (svg) => document.getElementById(svg.querySelector("use").getAttribute("href").slice(1));
  function draw(g, el, box) {
    const cs = getComputedStyle(el), b = el.getBoundingClientRect(), x = b.left - box.left, y = b.top - box.top;
    if (!b.width || cs.display === "none") return;
    g.save();
    g.globalAlpha = parseFloat(cs.opacity);
    if (el.matches(".blob")) {
      g.translate(x, y);
      g.scale(b.width / 200, b.height / 200);
      g.fillStyle = cs.fill;
      g.fill(new Path2D(symbol(el).firstElementChild.getAttribute("d")));
    } else if (el.tagName === "IMG") {
      if (el.complete && el.naturalWidth) g.drawImage(el, x, y, b.width, b.height);
    } else {
      if (!/^rgba\(.*, 0\)$|^transparent$/.test(cs.backgroundColor)) {
        const c = Math.min(b.height / 2, parseFloat(cs.borderTopLeftRadius) || 0);
        g.fillStyle = cs.backgroundColor;
        g.beginPath();
        g.moveTo(x + c, y);
        g.arcTo(x + b.width, y, x + b.width, y + b.height, c);
        g.arcTo(x + b.width, y + b.height, x, y + b.height, c);
        g.arcTo(x, y + b.height, x, y, c);
        g.arcTo(x, y, x + b.width, y, c);
        g.fill();
      }
      for (const svg of el.querySelectorAll("svg")) {
        const s = svg.getBoundingClientRect();
        g.save();
        g.translate(s.left - box.left, s.top - box.top);
        g.scale(s.width / 24, s.height / 24);
        g.strokeStyle = g.fillStyle = getComputedStyle(svg).color;
        for (const p of symbol(svg).querySelectorAll("path")) {
          const path = new Path2D(p.getAttribute("d"));
          if (p.getAttribute("fill") === "none") { g.lineWidth = parseFloat(p.getAttribute("stroke-width")); g.lineCap = g.lineJoin = "round"; g.stroke(path); } else g.fill(path);
        }
        g.restore();
      }
      // The words, a letter at a time: each goes where the page has it.
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
      while (walk.nextNode()) {
        const node = walk.currentNode, ts = getComputedStyle(node.parentElement), stroke = parseFloat(ts.webkitTextStrokeWidth) || 0;
        g.font = `${ts.fontWeight} ${ts.fontSize} ${ts.fontFamily}`;
        g.fillStyle = g.strokeStyle = ts.color;
        g.lineWidth = stroke;
        g.lineJoin = "round";
        g.textBaseline = "alphabetic";
        const rise = g.measureText("x").fontBoundingBoxAscent;
        for (let i = 0; i < node.length; i++) {
          if (/\s/.test(node.data[i])) continue;
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const l = range.getClientRects()[0];
          if (!l || !l.width) continue;
          g.fillText(node.data[i], l.left - box.left, l.top - box.top + rise);
          if (stroke) g.strokeText(node.data[i], l.left - box.left, l.top - box.top + rise);
        }
      }
    }
    g.restore();
  }
  function paint() {
    const box = hero.getBoundingClientRect();
    W = box.width;
    H = box.height;
    const limit = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), scale = Math.min(devicePixelRatio || 1, 2, limit / Math.max(W, H));
    const page = document.createElement("canvas"), g = page.getContext("2d");
    page.width = Math.round(W * scale);
    page.height = Math.round(H * scale);
    g.scale(scale, scale);
    g.fillStyle = getComputedStyle(hero).backgroundColor;
    g.fillRect(0, 0, W, H);
    for (const el of hero.querySelectorAll(".blob")) draw(g, el, box);
    for (const el of hero.querySelectorAll("[data-ink]:not(img)")) draw(g, el, box);
    for (const el of hero.querySelectorAll("img[data-ink]")) draw(g, el, box);
    gl.activeTexture(gl.TEXTURE0);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, page); } catch (e) { return false; }
    return true;
  }

  // ---- where it is ----
  let w = 300, side = 0, dpr = 1, x = 0, y = 0, vx = 0, vy = 0, clock = 0, last = 0;
  let home = null, held = null, stops = [], seen = true, running = false, moved = false;
  function place() {
    const h1 = hero.querySelector("h1"), box = hero.getBoundingClientRect(), size = parseFloat(getComputedStyle(h1).fontSize), ko = document.body.classList.contains("ko");
    w = clamp(size * (ko ? 1.5 : 1.36), 120, 320);
    dpr = Math.min(devicePixelRatio || 1, 3);
    side = Math.ceil(w * 1.42);
    canvas.width = canvas.height = Math.round(side * dpr);
    canvas.style.width = canvas.style.height = side + "px";
    grip.style.width = w * 0.98 + "px";
    grip.style.height = w * 0.83 + "px";
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (moved && home) { home = { x: clamp(home.x, w * 0.3, W - w * 0.3), y: clamp(home.y, w * 0.4, H - w * 0.4) }; return; }
    // Over the end of the last word, half on and half off it.
    const range = document.createRange();
    range.selectNodeContents(h1.lastElementChild);
    const r = range.getBoundingClientRect();
    home = { x: Math.min(r.right - box.left + size * 0.06, W - w * 0.36), y: r.top - box.top + r.height * (ko ? 0.62 : W < 600 ? 0.54 : 0.66) };
    // And clear of the lines under it: glass over small text only looks like
    // missing letters.
    const lede = hero.querySelector(".lede");
    if (lede) {
      range.selectNodeContents(lede);
      const t = range.getBoundingClientRect();
      if (home.x - w * 0.55 < t.right - box.left) home.y = Math.min(home.y, t.top - box.top - w * 0.46);
    }
  }
  function step(dt) {
    let to = home, k = 34, c = 9;
    if (held) { to = held; k = 460; c = 34; }
    else if (stops.length) { to = stops[0]; k = 46; c = 11.5; if (clock > to.until) stops.shift(); }
    else if (!still.matches) to = { x: home.x + Math.cos(clock * 0.52) * w * 0.045, y: home.y + Math.sin(clock * 0.77) * w * 0.03 };
    if (still.matches && !held) { x = to.x; y = to.y; vx = vy = 0; return; }
    for (let left = dt; left > 0; left -= 0.008) {
      const s = Math.min(0.008, left);
      vx += (k * (to.x - x) - c * vx) * s;
      vy += (k * (to.y - y) - c * vy) * s;
      x += vx * s;
      y += vy * s;
    }
  }
  function show() {
    // It leans into where it's going, and gives a little along the way.
    const lean = clamp(vx / 5200, -0.22, 0.22) + (still.matches ? 0 : Math.sin(clock * 0.9) * 0.022), q = Math.min(0.08, Math.hypot(vx, vy) / 14000), a = Math.atan2(vy, vx || 1e-6);
    const ca = Math.cos(a), sa = Math.sin(a), cl = Math.cos(lean), sl = Math.sin(lean);
    const m = (p, o) => [p * ca * ca + o * sa * sa, (p - o) * ca * sa, (p - o) * ca * sa, p * sa * sa + o * ca * ca];
    const [a0, a1, a2, a3] = m(1 + q, 1 - q), [b0, b1, b2, b3] = m(1 / (1 + q), 1 / (1 - q));
    const left = x - side / 2, top = y - side / 2;
    canvas.style.transform = `translate(${left}px, ${top}px)`;
    grip.style.transform = `translate(${x - w * 0.49}px, ${y - w * 0.415}px) rotate(${lean}rad)`;
    gl.uniform2f(at.size, W, H);
    gl.uniform2f(at.origin, left, top);
    gl.uniform2f(at.center, x, y);
    gl.uniform4f(at.fwd, a0 * cl + a1 * sl, -a0 * sl + a1 * cl, a2 * cl + a3 * sl, -a2 * sl + a3 * cl);
    gl.uniform4f(at.back, cl * b0 + sl * b2, cl * b1 + sl * b3, -sl * b0 + cl * b2, -sl * b1 + cl * b3);
    gl.uniform1f(at.w, w);
    gl.uniform1f(at.dpr, dpr);
    gl.uniform1f(at.height, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    if (!seen) { running = false; last = 0; return; }
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    clock += dt;
    step(dt);
    show();
    requestAnimationFrame(loop);
  }
  function go() { if (running || !seen || !home) return; running = true; requestAnimationFrame(loop); }

  grip.addEventListener("pointerdown", (e) => {
    const box = hero.getBoundingClientRect(), dx = e.clientX - box.left - x, dy = e.clientY - box.top - y;
    grip.setPointerCapture(e.pointerId);
    moved = true;
    stops = [];
    held = { x, y };
    const follow = (m) => { const b = hero.getBoundingClientRect(); held = { x: clamp(m.clientX - b.left - dx, w * 0.2, W - w * 0.2), y: clamp(m.clientY - b.top - dy, w * 0.3, H - w * 0.3) }; };
    const drop = () => {
      grip.removeEventListener("pointermove", follow);
      home = { x: clamp(x + vx * 0.16, w * 0.3, W - w * 0.3), y: clamp(y + vy * 0.16, w * 0.4, H - w * 0.4) };
      held = null;
    };
    grip.addEventListener("pointermove", follow);
    grip.addEventListener("pointerup", drop, { once: true });
    grip.addEventListener("pointercancel", drop, { once: true });
    e.preventDefault();
  });

  let soon = 0;
  function again() {
    clearTimeout(soon);
    soon = setTimeout(() => { paint(); place(); if (!running) { step(0.016); show(); } go(); }, 60);
  }
  const shape = new Image();
  shape.src = canvas.dataset.mark;
  const pictures = [...hero.querySelectorAll("img[data-ink]")], loaded = (i) => i.decode().catch(() => {});
  shape.decode().then(() => {
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, shape);
    return Promise.race([Promise.all([document.fonts ? document.fonts.ready : 0, ...pictures.map(loaded)]), new Promise((done) => setTimeout(done, 2500))]);
  }).then(() => {
    if (!paint()) return;
    place();
    // It comes in from the right, over the word, and settles on its end.
    if (still.matches) { x = home.x; y = home.y; }
    else { x = W + w; y = home.y - w * 0.5; stops = [{ x: home.x * 0.5, y: home.y - w * 0.75, until: 1.05 }]; }
    root.classList.add("has-glass");
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(hero);
    go();
  }).catch(() => {});
  pictures.forEach((i) => i.addEventListener("load", again));
  addEventListener("resize", again);
})();
