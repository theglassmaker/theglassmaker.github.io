// The piece of glass in the hero. It's the app's own: the seven-sided cookie
// its bubble has, and the same sums for how glass bends what's behind it, here
// as a small WebGL picture that follows a finger.
//
// What it bends is the page itself. The cookies, the words, the buttons and
// the phones are drawn once into a texture, where they are on the page, and
// again whenever the page changes shape.
(() => {
  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const canvas = hero && hero.querySelector(".lens");
  const grip = hero && hero.querySelector(".lens-grip");
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const sea = () => root.dataset.look === "sea";
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
  const FRAGMENT = `
    precision highp float;
    uniform sampler2D scene;
    uniform vec2 size;      // the scene, in CSS px
    uniform vec2 origin;    // this picture's top left corner in it
    uniform vec2 center;    // the glass
    uniform vec4 fwd, back; // how a quick move stretches it, and the way back
    uniform float r, turn, dpr, height, sea;

    // How far out the bubble's edge is, seven rounded sides (the app's CookieShape).
    float cookie(float a) {
      float lobe = 0.8975979; float t = abs(a - lobe * floor(a / lobe + .5)); float R = .39777;
      float s = .60223 * sin(t); float out_ = .60223 * cos(t) + sqrt(max(R * R - s * s, 0.));
      float f = lobe * .5 - t; float q = 1.29396 * sin(f); float in_ = 1.29396 * cos(f) - sqrt(max(R * R - q * q, 0.));
      return t <= .3076 ? out_ : in_;
    }
    float pebble(float a) { return .91 + .052 * sin(2. * a + 1.1) + .026 * sin(3. * a + 2.4); }
    float edge(vec2 q) { float a = atan(q.y, q.x) - turn; return (sea > .5 ? pebble(a) : cookie(a)) * r; }
    vec3 see(vec2 p) { return texture2D(scene, clamp(p / size, .001, .999)).rgb; }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, height - gl_FragCoord.y) / dpr + origin;
      vec2 d = p - center;
      vec2 q = vec2(dot(back.xy, d), dot(back.zw, d));
      float rho = length(q) + 1e-3; float e = edge(q) - rho; vec2 n = q / rho;

      // Its shadow: soft, below it, and only just there.
      vec2 k = q - vec2(0., r * .13);
      float shade = .15 * smoothstep(-r * .30, r * .16, edge(k) - length(k));

      vec3 c;
      float up = clamp(-(n.x * .62 + n.y * .78), 0., 1.);
      if (sea < .5) {
        // Clear glass: true in the middle, and bent more and more toward the
        // edge, red and blue not quite as far as each other.
        float u = clamp(e / (.40 * r), 0., 1.); float f = pow(1. - u, 2.6);
        vec3 z = 1. / 1.05 - .34 * f * vec3(.965, 1., 1.035);
        c = vec3(see(center + vec2(dot(fwd.xy, q * z.r), dot(fwd.zw, q * z.r))).r,
                 see(center + vec2(dot(fwd.xy, q * z.g), dot(fwd.zw, q * z.g))).g,
                 see(center + vec2(dot(fwd.xy, q * z.b), dot(fwd.zw, q * z.b))).b);
        float v = clamp(e / (.20 * r), 0., 1.); float light = pow(1. - v, 2.2) * (.58 * up + .06);
        c = mix(c, vec3(1.), .09 + light * .91);
      } else {
        // Sea glass: frosted right through, a little color of its own, and
        // lit from the top left like the app's.
        vec3 sum = vec3(0.); float u = clamp(e / (.5 * r), 0., 1.); float f = pow(1. - u, 2.);
        for (int i = 0; i < 20; i++) { float j = float(i); float a = j * 2.39996; sum += see(p - n * f * r * .16 + vec2(cos(a), sin(a)) * sqrt(j + .5) * r * .030); }
        c = sum / 20.;
        float grain = fract(sin(dot(floor(p * 1.6), vec2(12.9898, 78.233))) * 43758.5453) - .5;
        c = mix(c, vec3(.80, .885, .90), .46) + grain * .035;
        float v = clamp(e / (.42 * r), 0., 1.); c = mix(c, vec3(1.), pow(1. - v, 1.8) * (.62 * up + .20)); c *= 1. - .10 * (1. - v) * (1. - up) * max(n.y, 0.);
      }
      float a = clamp(e * dpr / 1.3 + .5, 0., 1.);
      gl_FragColor = vec4(c * a + vec3(.16, .05, .12) * shade * (1. - a), a + shade * (1. - a));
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
  gl.bindAttribLocation(program, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  const at = {};
  for (const name of ["size", "origin", "center", "fwd", "back", "r", "turn", "dpr", "height", "sea"]) at[name] = gl.getUniformLocation(program, name);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  // ---- the page, as a picture ----
  let W = 0, H = 0;
  const symbol = (svg) => document.getElementById(svg.querySelector("use").getAttribute("href").slice(1));

  function draw(g, el, box) {
    const cs = getComputedStyle(el), b = el.getBoundingClientRect(), x = b.left - box.left, y = b.top - box.top;
    if (!b.width || cs.display === "none") return;
    g.save();
    g.globalAlpha = parseFloat(cs.opacity);
    if (el.matches(".ck") && sea()) {
      // Washed onto the paper instead of cut out of it (sea.css).
      const r = b.width / 2, wash = g.createRadialGradient(x + r, y + r, 0, x + r, y + r, r), rgb = cs.color.match(/[\d.]+/g).slice(0, 3);
      wash.addColorStop(0, `rgba(${rgb}, .46)`);
      wash.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = wash;
      g.fillRect(x, y, b.width, b.height);
      g.restore();
      return;
    }
    if (el.matches(".ck")) {
      g.translate(x, y);
      g.scale(b.width / 100, b.height / 100);
      g.fillStyle = cs.color;
      g.fill(new Path2D(symbol(el).firstElementChild.getAttribute("d")));
      g.restore();
      return;
    }
    if (el.tagName === "IMG") {
      if (el.complete && el.naturalWidth) g.drawImage(el, x, y, b.width, b.height);
      g.restore();
      return;
    }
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
      const s = svg.getBoundingClientRect(), color = getComputedStyle(svg).color;
      g.save();
      g.translate(s.left - box.left, s.top - box.top);
      g.scale(s.width / 24, s.height / 24);
      g.strokeStyle = g.fillStyle = color;
      for (const p of symbol(svg).querySelectorAll("path")) {
        const path = new Path2D(p.getAttribute("d"));
        if (p.getAttribute("fill") === "none") {
          g.lineWidth = parseFloat(p.getAttribute("stroke-width"));
          g.lineCap = g.lineJoin = "round";
          g.stroke(path);
        } else g.fill(path);
      }
      g.restore();
    }
    // The words, a letter at a time: each goes where the page has it.
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
    while (walk.nextNode()) {
      const node = walk.currentNode, ts = getComputedStyle(node.parentElement);
      g.font = `${ts.fontWeight} ${ts.fontSize} ${ts.fontFamily}`;
      g.fillStyle = ts.color;
      g.textBaseline = "alphabetic";
      const rise = g.measureText("x").fontBoundingBoxAscent;
      for (let i = 0; i < node.length; i++) {
        const letter = node.data[i];
        if (/\s/.test(letter)) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const l = range.getClientRects()[0];
        if (l && l.width) g.fillText(letter, l.left - box.left, l.top - box.top + rise);
      }
    }
    g.restore();
  }

  function paint() {
    const box = hero.getBoundingClientRect();
    W = box.width;
    H = box.height;
    const limit = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const scale = Math.min(devicePixelRatio || 1, 2, limit / Math.max(W, H));
    const page = document.createElement("canvas");
    page.width = Math.round(W * scale);
    page.height = Math.round(H * scale);
    const g = page.getContext("2d");
    g.scale(scale, scale);
    g.fillStyle = getComputedStyle(hero).backgroundColor;
    g.fillRect(0, 0, W, H);
    for (const el of hero.querySelectorAll(".ck")) draw(g, el, box);
    for (const el of hero.querySelectorAll("img[data-ink]")) draw(g, el, box);
    for (const el of hero.querySelectorAll("[data-ink]:not(img)")) draw(g, el, box);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, page); } catch (e) { return false; }
    return true;
  }

  // ---- where it is ----
  let r = 100, side = 0, dpr = 1, x = 0, y = 0, vx = 0, vy = 0, turn = 0.3, clock = 0, last = 0;
  let home = null, held = null, stops = [], seen = true, running = false, moved = false;

  function place() {
    const h1 = hero.querySelector("h1"), box = hero.getBoundingClientRect(), size = parseFloat(getComputedStyle(h1).fontSize);
    r = clamp(size * 0.64, 54, 128);
    dpr = Math.min(devicePixelRatio || 1, 3);
    side = Math.ceil(r * 2.7);
    canvas.width = canvas.height = Math.round(side * dpr);
    canvas.style.width = canvas.style.height = side + "px";
    grip.style.width = grip.style.height = r * 1.86 + "px";
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (moved && home) {
      home = { x: clamp(home.x, r * 0.4, W - r * 0.4), y: clamp(home.y, r * 0.6, H - r * 0.6) };
      return;
    }
    // Over the end of "Glass". A Korean letter is a whole square, so only half of the last one.
    const words = [...h1.children].find((s) => s.offsetWidth) || h1, range = document.createRange();
    range.selectNodeContents(words.lastChild);
    const w = range.getBoundingClientRect();
    home = { x: w.right - box.left + r * (document.body.classList.contains("ko") ? 0.5 : 0.02), y: w.top - box.top + w.height * 0.4 };
  }

  function step(dt) {
    let to = home, k = 34, c = 9;
    if (held) { to = held; k = 460; c = 34; }
    else if (stops.length) {
      to = stops[0];
      k = 46;
      c = 11.5;
      if (clock > to.until) stops.shift();
    } else if (!still.matches) to = { x: home.x + Math.cos(clock * 0.52) * r * 0.20, y: home.y + Math.sin(clock * 0.77) * r * 0.09 };
    if (still.matches && !held) { x = to.x; y = to.y; vx = vy = 0; return; }
    for (let left = dt; left > 0; left -= 0.008) {
      const s = Math.min(0.008, left);
      vx += (k * (to.x - x) - c * vx) * s;
      vy += (k * (to.y - y) - c * vy) * s;
      x += vx * s;
      y += vy * s;
    }
    turn += (0.10 + vx * 0.0011) * dt;
  }

  function show() {
    const speed = Math.hypot(vx, vy), q = Math.min(0.11, speed / 11000), a = speed > 1 ? Math.atan2(vy, vx) : 0, cs = Math.cos(a), sn = Math.sin(a);
    const m = (p, o) => [p * cs * cs + o * sn * sn, (p - o) * cs * sn, (p - o) * cs * sn, p * sn * sn + o * cs * cs];
    const left = x - side / 2, top = y - side / 2;
    canvas.style.transform = `translate(${left}px, ${top}px)`;
    grip.style.transform = `translate(${x - r * 0.93}px, ${y - r * 0.93}px)`;
    gl.uniform2f(at.size, W, H);
    gl.uniform2f(at.origin, left, top);
    gl.uniform2f(at.center, x, y);
    gl.uniform4fv(at.fwd, m(1 + q, 1 - q));
    gl.uniform4fv(at.back, m(1 / (1 + q), 1 / (1 - q)));
    gl.uniform1f(at.r, r);
    gl.uniform1f(at.turn, turn);
    gl.uniform1f(at.dpr, dpr);
    gl.uniform1f(at.height, canvas.height);
    gl.uniform1f(at.sea, sea() ? 1 : 0);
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
  function go() {
    if (running || !seen || !home) return;
    running = true;
    requestAnimationFrame(loop);
  }

  grip.addEventListener("pointerdown", (e) => {
    const box = hero.getBoundingClientRect(), dx = e.clientX - box.left - x, dy = e.clientY - box.top - y;
    grip.setPointerCapture(e.pointerId);
    moved = true;
    stops = [];
    held = { x, y };
    const follow = (m) => {
      const b = hero.getBoundingClientRect();
      held = { x: clamp(m.clientX - b.left - dx, r * 0.2, W - r * 0.2), y: clamp(m.clientY - b.top - dy, r * 0.4, H - r * 0.4) };
    };
    const drop = () => {
      grip.removeEventListener("pointermove", follow);
      home = { x: clamp(x + vx * 0.16, r * 0.4, W - r * 0.4), y: clamp(y + vy * 0.16, r * 0.6, H - r * 0.6) };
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

  const picture = hero.querySelector("img[data-ink]");
  const ready = [document.fonts ? document.fonts.ready : 0, picture && picture.decode ? picture.decode().catch(() => {}) : 0];
  Promise.race([Promise.all(ready), new Promise((done) => setTimeout(done, 2500))]).then(() => {
    if (!paint()) return;
    place();
    // It comes in from the right, over the words, and settles on the last ones.
    if (still.matches) { x = home.x; y = home.y; }
    else {
      x = W + r * 1.5;
      y = home.y + r * 0.7;
      stops = [{ x: home.x * 0.44, y: home.y - r * 1.5, until: 1.05 }];
    }
    root.classList.add("has-glass");
    new IntersectionObserver((seenNow) => { seen = seenNow[0].isIntersecting; go(); }).observe(hero);
    go();
  });
  picture.addEventListener("load", again);
  addEventListener("resize", again);
  addEventListener("glasscast:look", again);
})();
