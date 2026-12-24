// A small WebGL2 renderer: pictures, words, flat pieces and the glass. All in dp;
// the top left is 0, 0.
function Renderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let W = 960, H = 540, S = 2, flip = -1, vw = 0, vh = 0;

  const VERTEX = `#version 300 es
    in vec2 a; uniform vec4 rect; uniform vec2 view; uniform float flip, spin; out vec2 p; out vec2 uv;
    void main() { uv = a; p = rect.xy + a * rect.zw; if (spin != 0.) { vec2 m = rect.xy + rect.zw * .5, d = p - m; float s = sin(spin), k = cos(spin); p = m + vec2(d.x * k - d.y * s, d.x * s + d.y * k); } vec2 c = p / view * 2. - 1.; gl_Position = vec4(c.x, flip < 0. ? -c.y : c.y, 0., 1.); }`;
  const HEAD = `#version 300 es
    precision highp float; precision highp int; in vec2 p; in vec2 uv; out vec4 o; uniform float px;`;

  const SDF = `
    float sdBox(vec2 q0, vec2 b, float r) { float c = min(r, min(b.x, b.y)); vec2 q = abs(q0) - b + c; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - c; }
    // Material's seven-sided cookie: arcs of one circle bulging out and of another curving in.
    float sdCookie(vec2 q0, float big, float turn) {
      vec2 q = q0 / big; float lobe = .8975979; float a = atan(q.y, q.x) + 1.5707963 + turn; a = abs(a - lobe * floor(a / lobe + .5)); float r = length(q);
      vec2 v = vec2(r * cos(a), r * sin(a)); vec2 out0 = vec2(.60223, 0.), in0 = vec2(1.16583, .56139); vec2 e = in0 - out0, w = v - out0;
      return (e.x * w.y - e.y * w.x > 0. ? .39777 - length(v - in0) : length(w) - .39777) * big;
    }`;

  // How much lighter a piece is at its edge (PageGlass.kt).
  const LIGHT = `
    const vec2 SUN = vec2(-.419, -.908);
    float pieceLight(float deep, float small, float seen, float body, float from, float night) {
      float glow = clamp(1. - deep / (clamp(small * .42, 3.5, 9.5) * 1.7), 0., 1.); float dark = mix(.58, 1., seen) * .19 * glow * glow * glow;
      float pale = smoothstep(.25, .80, seen); float reach = clamp(small * .62, 5., 14.);
      float lit = pow(clamp(1. - deep / reach, 0., 1.), 1.8) * (smoothstep(-.15, 1., from) + .38 * smoothstep(-.15, 1., -from));
      lit *= mix(1., smoothstep(-.35, 1.2, deep), pale);
      float day = mix(.5, 1., body) * (mix(.20, .56, pale) * lit + mix(.14, 1., pale) * .08 * smoothstep(0., reach, deep));
      return mix(day, dark, night);
    }`;

  const FRAG = {
    // A picture. [round] cuts its corners, [ink] is what a word is written in (its alpha 0 leaves a picture as it is).
    pic: HEAD + SDF + `uniform sampler2D tex; uniform vec4 part; uniform vec4 rect; uniform float alpha, round_, cookie, turn; uniform vec4 ink; uniform vec4 clip;
      void main() { vec4 c = texture(tex, part.xy + uv * part.zw); if (ink.a > 0.) c = vec4(ink.rgb, 1.) * c.a * ink.a; float k = alpha;
        if (round_ >= 0.) { vec2 h = rect.zw * .5; vec2 q = p - rect.xy - h; float d = sdBox(q, h, round_); if (cookie > 0.) d = mix(d, sdCookie(q, h.x, turn), cookie); k *= clamp(.5 - d * px, 0., 1.); }
        if (clip.z > 0.) { k *= smoothstep(clip.x, clip.x + clip.z, p.x) * (1. - smoothstep(clip.y - clip.z, clip.y, p.x)); }
        o = c * k; }`,
    // The page: its color, and a picture melting into it.
    page: HEAD + SDF + `uniform vec3 wash, ground, spot; uniform sampler2D a, b, sky; uniform vec4 ra, rb; uniform float ka, kb, ks, turn, kspot, dusk;
      vec3 over(vec3 c, sampler2D t, vec4 r, float k) {
        vec2 q = (p - r.xy) / r.zw; if (k <= 0. || q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return c;
        float x = clamp(q.x / .50, 0., 1.), y = clamp((q.y - .46) / .52, 0., 1.);
        float m = x * x * (3. - 2. * x); m *= m * .45 + .55; m *= 1. - y * y * (3. - 2. * y);
        return mix(c, texture(t, q).rgb, m * k);
      }
      void main() {
        float y = clamp(p.y / 400., 0., 1.); vec3 c = mix(wash, ground, y * y * (3. - 2. * y));
        if (kspot > 0.) { float e = min(sdCookie(p - vec2(-14., 474.), 178., turn), sdCookie(p - vec2(932., 500.), 132., .3 - turn * 1.3)); e = min(e, sdCookie(p - vec2(438., -62.), 118., .5 + turn));
          c = mix(c, spot, clamp(.5 - e * px, 0., 1.) * kspot); }
        if (ks > 0.) { vec4 s = texture(sky, p / vec2(960., 540.)); vec3 v = s.rgb / max(s.a, .001);
          // The way a day goes: what's bright comes down to dusk, and blue goes last.
          if (dusk > 0.) v = mix(v, vec3(.425, .447, .519) * pow(max(v, 0.) / .95, vec3(1.45)), dusk);
          c = mix(c, v * s.a + c * (1. - s.a), ks); }
        c = over(c, a, ra, ka); c = over(c, b, rb, kb);
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5; o = vec4(c + n / 255., 1.); }`,
    // Three colors from top to bottom.
    ramp: HEAD + `uniform vec3 c0, c1, c2; void main() { o = vec4(uv.y < .5 ? mix(c0, c1, uv.y * 2.) : mix(c1, c2, uv.y * 2. - 1.), 1.); }`,
    veil: HEAD + `uniform vec4 fill; void main() { o = vec4(fill.rgb * fill.a, fill.a); }`,
    // The least of a glow round what the remote is on.
    glow: HEAD + SDF + `uniform vec4 box, fill; uniform float rad, reach; void main() { float d = sdBox(p - box.xy, box.zw, rad); float k = max(d, 0.) / reach; float g = exp(-k * k * 2.2) * fill.a * clamp(d + 1., 0., 1.); o = vec4(fill.rgb * g, g); }`,
    blur: HEAD + `uniform sampler2D tex; uniform vec2 step_; uniform float sigma;
      void main() { vec4 s = texture(tex, uv); float t = 1.; for (int i = 1; i < 25; i++) { float x = float(i); if (x > sigma * 2.6) break; float w = exp(-x * x / (2. * sigma * sigma)); s += (texture(tex, uv + step_ * x) + texture(tex, uv - step_ * x)) * w; t += 2. * w; } o = s / t; }`,
    small: HEAD + `uniform sampler2D tex; uniform vec2 step_; void main() { o = (texture(tex, uv + step_ * vec2(-1., -1.)) + texture(tex, uv + step_ * vec2(1., -1.)) + texture(tex, uv + step_ * vec2(-1., 1.)) + texture(tex, uv + step_ * vec2(1., 1.))) * .25; }`,
    // A flat piece of the page: a pill, a card, a button.
    piece: HEAD + SDF + LIGHT + `uniform vec4 box; uniform float rad, light, lift, alpha, night, cookie, turn; uniform vec4 fill;
      float shape(vec2 q) { float d = sdBox(q, box.zw, rad); return cookie > 0. ? mix(d, sdCookie(q, box.z, turn), cookie) : d; }
      void main() { vec2 q = p - box.xy; float d = shape(q); if (d > 14.) discard; float cov = clamp(.5 - d * px, 0., 1.); float sh = 0.;
        if (cov < .999 && lift > 0.) { float under = shape(q - vec2(0., mix(.6, 1.6, night))); sh = lift * mix(.7, 1., night) * exp(-max(under, 0.) / mix(2.6, 4.2, night)) * (1. - cov) * clamp((14. - d) / 6., 0., 1.); }
        float own = dot(fill.rgb, vec3(.213, .715, .072)), from = 0.;
        if (light > 0. && night < .5 && d > -14.) { vec2 n = vec2(shape(q + vec2(.4, 0.)) - shape(q - vec2(.4, 0.)), shape(q + vec2(0., .4)) - shape(q - vec2(0., .4))); from = dot(n, SUN) / max(length(n), .0001); }
        float li = light * pieceLight(max(-d, 0.), min(box.z, box.w), clamp(mix(1. - own, own, fill.a), 0., 1.), fill.a, from, night);
        vec3 c = fill.rgb * fill.a * (1. - li) + li; float a = fill.a * (1. - li) + li;
        o = vec4(c * cov + fill.rgb * .22 * sh, a * cov + sh) * alpha; }`,
    // The glass (Melt.kt): up to [N] rounded boxes joined into one body, bending what's behind it.
    glass: HEAD + SDF + LIGHT + `const int N = 10; uniform sampler2D sharp, soft; uniform vec2 view; uniform vec4 box[N], tint[N], keep[N]; uniform float rad[N]; uniform vec4 cookie; uniform int count;
      uniform float bevel, bend, rim, shade, clear_, alpha, even; uniform vec3 ground;
      vec3 page(vec2 q) { vec2 t = clamp(q / view, .001, .999); return mix(texture(soft, t).rgb, texture(sharp, t).rgb, clear_); }
      float one(int i, vec2 q) {
        if (keep[i].w > .5 && keep[i].w < 1.5) { vec2 s = box[i].zw - box[i].xy, v = q - box[i].xy; return length(v - s * clamp(dot(v, s) / max(dot(s, s), .001), 0., 1.)) - rad[i]; }
        float e = sdBox(q - box[i].xy, box[i].zw, rad[i]);
        if (float(i) == cookie.x && cookie.y > 0.) e = mix(e, sdCookie(q - box[i].xy, box[i].z, cookie.z), cookie.y);
        return e;
      }
      float field(vec2 q) { float d = 1e4; for (int i = 0; i < N; i++) { if (i >= count) break; float e = one(i, q), m = keep[i].z + .01, h = max(m - abs(d - e), 0.) / m; d = min(d, e) - h * h * m * .25; } return d; }
      void main() {
        float d = field(p); if (d > 16.) discard; float cov = clamp(.5 - d * px, 0., 1.), sh = 0.;
        if (cov < .999) sh = shade * exp(-max(field(p - vec2(0., 1.5)), 0.) / 5.) * (1. - cov) * clamp((16. - d) / 6., 0., 1.);
        if (cov < .004) { o = vec4(0., 0., 0., sh) * alpha; return; }
        vec2 g = vec2(field(p + vec2(.5, 0.)) - field(p - vec2(.5, 0.)), field(p + vec2(0., .5)) - field(p - vec2(0., .5))); vec2 n = g / max(length(g), .0001);
        float t = clamp(-d / bevel, 0., 1.), slope = 1. - sqrt(max(1. - (1. - t) * (1. - t), 0.)); vec2 off = n * (-slope * bend);
        vec3 c = vec3(page(p + off * .84).r, page(p + off).g, page(p + off * 1.16).b); vec3 weigh = vec3(.213, .715, .072);
        vec3 apart = abs(c - ground); float busy = clamp(max(apart.r, max(apart.g, apart.b)) * 3. - .12, 0., 1.);
        float l = dot(c, weigh); c = clamp(mix(vec3(l), c, 1.25), 0., 1.);
        vec4 sum = vec4(0.); vec2 lim = vec2(0.); float all = 0., lean = 0., size = 0.;
        for (int i = 0; i < N; i++) { if (i >= count) break; if (keep[i].w > .5 && keep[i].w < 1.5) continue; float e = one(i, p), w = exp(-max(e - d, 0.) / (2.6 + keep[i].z * .16)); 
          // A bar (2) is under whatever else is there.
          float over = keep[i].w > 1.5 ? 1. : 1. + 7. * smoothstep(5., -7., e);
          w *= over; sum += tint[i] * w; lim += keep[i].xy * w; all += w; vec2 q = clamp((p - box[i].xy) / max(box[i].zw, vec2(1.)), -1., 1.); lean += (q.x * n.y + q.y * n.x) * w; size += min(box[i].z, box[i].w) * w; }
        vec4 k = sum / max(all, .0001); lim /= max(all, .0001); c = mix(c, k.rgb, k.a);
        float s = dot(c, weigh), kl = dot(k.rgb, weigh), dimm = kl * k.a, bright = dimm + 1. - k.a, lo = max(dimm, lim.x), hi = max(min(bright, lim.y), lo);
        float to = lo + clamp((s - dimm) / max(bright - dimm, .001), 0., 1.) * (hi - lo);
        if (to < s) c = c * (to / max(s, .001)); else c = 1. - (1. - c) * ((1. - to) / max(1. - s, .001));
        vec3 own = to < kl ? k.rgb * (to / max(kl, .001)) : 1. - (1. - k.rgb) * ((1. - to) / max(1. - kl, .001)); c = mix(c, own, .42 * k.a / .5);
        float along = clamp(.5 + .62 * lean / max(all, .0001), 0., 1.), lit = along * along * (3. - 2. * along);
        float power = rim * mix(.55, 1., kl) * mix(.62, 1., busy) * (1. - even), glow = clamp(1. + d / 8., 0., 1.), hair = clamp(1. - abs(d + .75) / .95, 0., 1.);
        c += (1. - c) * clamp(power * lit * (glow * glow * glow * .24 + hair * .62), 0., 1.);
        if (even > 0.) c += (1. - c) * (even * pieceLight(max(-d, 0.), size / max(all, .0001), kl, 1., dot(n, SUN), step(.5, 1. - kl)));
        o = vec4(c * cov, cov + sh) * alpha; }`
  };

  // Everything that falls, in one go: where it is, how long and wide, how strong, how far it leans.
  const FALL_V = `#version 300 es
    in vec2 a; in vec4 q; in vec4 r; uniform vec2 view; uniform float unit; out vec2 uv; out float alpha; out float kind;
    void main() { uv = a; alpha = r.x; kind = r.z; vec2 at = r.z > .5 ? q.xy + (a - .5) * 2. * q.w : q.xy + vec2((a.x - .5) * 2. * q.w - r.y * q.z * a.y, q.z * a.y); vec2 c = at * unit / view * 2. - 1.; gl_Position = vec4(c, 0., 1.); }`;
  const FALL_F = `#version 300 es
    precision highp float; in vec2 uv; in float alpha; in float kind; uniform vec4 top_, foot; out vec4 o;
    void main() { vec4 c = mix(top_, foot, uv.y); float k = kind > .5 ? smoothstep(1., .35, length(uv * 2. - 1.)) : smoothstep(0., .5, .5 - abs(uv.x - .5) + .12) ; float s = alpha * c.a * k; o = vec4(c.rgb * s, s); }`;
  let falls = null;
  function rain(list, look) {
    if (!falls) {
      const make = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const id = gl.createProgram(); gl.attachShader(id, make(gl.VERTEX_SHADER, FALL_V)); gl.attachShader(id, make(gl.FRAGMENT_SHADER, FALL_F)); gl.bindAttribLocation(id, 0, "a"); gl.bindAttribLocation(id, 1, "q"); gl.bindAttribLocation(id, 2, "r"); gl.linkProgram(id);
      falls = { id, buffer: gl.createBuffer(), at: Object.fromEntries(["view", "unit", "top_", "foot"].map(n => [n, gl.getUniformLocation(id, n)])) };
    }
    const data = new Float32Array(list.length * 8); list.forEach((d, i) => data.set([d.x, d.y, d.l, d.w, d.a, d.lean || 0, d.round ? 1 : 0, 0], i * 8));
    gl.useProgram(falls.id); gl.bindBuffer(gl.ARRAY_BUFFER, falls.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    for (const [slot, off] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, off); gl.vertexAttribDivisor(slot, 1); }
    gl.uniform2f(falls.at.view, W, H); gl.uniform1f(falls.at.unit, look.unit); gl.uniform4f(falls.at.top_, ...look.top); gl.uniform4f(falls.at.foot, ...look.foot);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  }

  const programs = {};
  function use(name) {
    let p = programs[name];
    if (!p) {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ": " + gl.getShaderInfoLog(s)); return s; };
      const id = gl.createProgram();
      gl.attachShader(id, make(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(id, make(gl.FRAGMENT_SHADER, FRAG[name]));
      gl.bindAttribLocation(id, 0, "a"); gl.linkProgram(id);
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(name + ": " + gl.getProgramInfoLog(id));
      p = programs[name] = { id, at: {} };
    }
    gl.useProgram(p.id);
    p.set = (k, ...v) => {
      if (!(k in p.at)) p.at[k] = gl.getUniformLocation(p.id, k);
      const l = p.at[k]; if (l === null) return;
      if (v[0] && v[0].length !== undefined) { const f = v[0], n = v[1] || f.length; n === 1 ? gl.uniform1fv(l, f) : n === 2 ? gl.uniform2fv(l, f) : n === 3 ? gl.uniform3fv(l, f) : gl.uniform4fv(l, f); }
      else gl["uniform" + v.length + "f"](l, ...v);
    };
    p.int = (k, v) => { if (!(k in p.at)) p.at[k] = gl.getUniformLocation(p.id, k); if (p.at[k] !== null) gl.uniform1i(p.at[k], v); };
    p.tex = (k, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); p.int(k, unit); };
    p.go = (x, y, w, h) => { p.set("rect", x, y, w, h); p.set("view", W, H); p.set("flip", flip); p.set("px", S); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    return p;
  }
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  function params(mip) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); params();
  function texture(source, mip = true, old = null) {
    const t = old || gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); params(mip); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  function frame(w, h) {
    const tex = gl.createTexture(), id = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); params();
    gl.bindFramebuffer(gl.FRAMEBUFFER, id); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, id, w, h };
  }
  const mips = f => { gl.bindTexture(gl.TEXTURE_2D, f.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); };
  function into(f) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.id : null); const w = f ? f.w : canvas.width, h = f ? f.h : canvas.height;
    gl.viewport(0, 0, w, h); flip = f ? 1 : -1; vw = w; vh = h;
  }

  let frames = {};
  function size(scale) {
    S = scale; canvas.width = Math.round(W * S); canvas.height = Math.round(H * S);
    for (const k in frames) { gl.deleteTexture(frames[k].tex); gl.deleteFramebuffer(frames[k].id); }
    const q = 4, sw = Math.ceil(canvas.width / q), sh = Math.ceil(canvas.height / q);
    frames = { page: frame(canvas.width, canvas.height), sky: frame(Math.round(canvas.width * .75), Math.round(canvas.height * .75)), old: frame(canvas.width, canvas.height), scene: frame(canvas.width, canvas.height), pageSoft: frame(sw, sh), sceneSoft: frame(sw, sh), sceneSofter: frame(sw, sh), t: frame(sw, sh) };
  }

  /** [from], small and blurred by [dp], in [to]. */
  function soften(from, to, dp) {
    gl.disable(gl.BLEND);
    into(frames.t); let p = use("small"); p.tex("tex", 0, from.tex); p.set("step_", 1 / from.w, 1 / from.h); p.go(0, 0, W, H);
    const sigma = Math.max(.6, dp * S / 4);
    const pass = (a, b, x, y) => { into(b); const q = use("blur"); q.tex("tex", 0, a.tex); q.set("step_", x / a.w, y / a.h); q.set("sigma", sigma); q.go(0, 0, W, H); };
    pass(frames.t, to, 1, 0); into(frames.t); p = use("pic"); 
    // across, then down, and back into place
    pass(to, frames.t, 0, 1); into(to); p = use("blur"); p.tex("tex", 0, frames.t.tex); p.set("step_", 0, 0); p.set("sigma", .1); p.go(0, 0, W, H);
    gl.enable(gl.BLEND);
  }

  const none = [0, 0, 0, 0];
  function pic(tex, x, y, w, h, o = {}) {
    if (o.alpha !== undefined && o.alpha <= .002) return;
    const p = use("pic"); p.tex("tex", 0, tex); p.set("part", ...(o.part || [0, 0, 1, 1])); p.set("spin", o.spin || 0); p.set("alpha", o.alpha === undefined ? 1 : o.alpha); p.set("round_", o.round === undefined ? -1 : o.round);
    p.set("cookie", o.cookie || 0); p.set("turn", o.turn || 0); p.set("ink", ...(o.ink ? [...o.ink, o.inkAlpha === undefined ? 1 : o.inkAlpha] : none)); p.set("clip", ...(o.clip || none)); p.go(x, y, w, h);
  }
  function piece(x, y, w, h, r, fill, a = 1, o = {}) {
    const k = o.alpha === undefined ? 1 : o.alpha; if (k <= .002 || w <= 0 || h <= 0) return;
    const p = use("piece"); p.set("box", x + w / 2, y + h / 2, w / 2, h / 2); p.set("rad", r); p.set("fill", ...fill, a); p.set("light", o.light === undefined ? 1 : o.light); p.set("lift", o.lift === undefined ? .075 * a : o.lift);
    p.set("alpha", k); p.set("night", o.night ? 1 : 0); p.set("cookie", o.cookie || 0); p.set("turn", o.turn || 0); p.go(x - 14, y - 14, w + 28, h + 28);
  }
  const lum = c => c.reduce((s, v, i) => s + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), 0);
  // The least, or most, light the glass may have for what's written on it to read.
  const room = ink => { const l = lum(ink); return l < .4 ? [Math.min(1, Math.max(0, 4.7 * (l + .05) - .05)) ** (1 / 2.2), 1] : [0, Math.min(1, Math.max(0, (l + .05) / 4.7 - .05)) ** (1 / 2.2)]; };
  /** One body of glass. pieces: {x, y, w, h, r, color, strength, ink, pull, thread, cookie, turn} */
  function glass(pieces, look) {
    const N = 10, box = new Float32Array(N * 4), tint = new Float32Array(N * 4), keep = new Float32Array(N * 4), rad = new Float32Array(N), cookie = [-1, 0, 0, 0];
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9, short = 1e9, n = 0;
    for (const q of pieces) {
      if (n >= N) break; const i = n * 4;
      if (q.thread) { box.set([q.x, q.y, q.x2, q.y2], i); rad[n] = q.r; keep.set([0, 1, q.pull, 1], i); n++; continue; }
      if (q.w < 1 || q.h < 1) continue;
      box.set([q.x + q.w / 2, q.y + q.h / 2, q.w / 2, q.h / 2], i); rad[n] = q.r; tint.set([...q.color, q.strength], i); const k = q.ink ? room(q.ink) : [0, 1]; keep.set([k[0], k[1], q.pull || 0, q.under ? 2 : 0], i);
      if (q.cookie) { cookie[0] = n; cookie[1] = q.cookie; cookie[2] = q.turn || 0; }
      l = Math.min(l, q.x); t = Math.min(t, q.y); r = Math.max(r, q.x + q.w); b = Math.max(b, q.y + q.h); short = Math.min(short, q.w / 2, q.h / 2); n++;
    }
    if (!n) return;
    const p = use("glass"); p.tex("sharp", 0, look.sharp.tex); p.tex("soft", 1, look.soft.tex);
    p.set("box[0]", box, 4); p.set("tint[0]", tint, 4); p.set("keep[0]", keep, 4); p.set("rad[0]", rad, 1); p.set("cookie", ...cookie); p.int("count", n);
    p.set("bevel", Math.min(22, Math.max(5, short * .8))); p.set("bend", (look.bend === undefined ? 35 : look.bend) * Math.min(1.15, short / 28)); p.set("rim", look.rim); p.set("shade", look.shade); p.set("clear_", look.clear || 0);
    p.set("alpha", look.alpha === undefined ? 1 : look.alpha); p.set("even", look.even || 0); p.set("ground", ...look.ground);
    const m = 20; p.go(l - m, t - m, r - l + m * 2, b - t + m * 2);
  }
  function page(o) {
    into(frames.page); gl.disable(gl.BLEND); const p = use("page"); p.set("wash", ...o.wash); p.set("ground", ...o.ground); p.set("spot", ...o.spot); p.set("turn", o.turn || 0); p.set("kspot", o.kspot || 0); p.set("dusk", o.dusk || 0);
    p.tex("a", 0, o.a ? o.a.tex : blank); p.tex("b", 1, o.b ? o.b.tex : blank); p.tex("sky", 2, o.sky || blank); p.set("ka", o.a ? o.a.k : 0); p.set("kb", o.b ? o.b.k : 0); p.set("ks", o.sky ? o.ks : 0);
    p.set("ra", ...(o.a ? o.a.at : none)); p.set("rb", ...(o.b ? o.b.at : none)); p.go(0, 0, W, H); gl.enable(gl.BLEND);
  }
  function glow(x, y, w, h, r, color, a, reach) { if (a <= .003) return; const p = use("glow"), m = reach * 1.9; p.set("box", x + w / 2, y + h / 2, w / 2, h / 2); p.set("rad", r); p.set("reach", reach); p.set("fill", ...color, a); p.go(x - m, y - m, w + m * 2, h + m * 2); }
  function ramp(colors) { const p = use("ramp"); gl.disable(gl.BLEND); p.set("c0", ...colors[0]); p.set("c1", ...colors[1]); p.set("c2", ...colors[2]); p.go(0, 0, W, H); gl.enable(gl.BLEND); }
  function clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  function veil(color, a) { if (a <= .002) return; const p = use("veil"); p.set("fill", ...color, a); p.go(0, 0, W, H); }
  function whole(f, alpha = 1) { if (alpha >= 1) gl.disable(gl.BLEND); pic(f.tex, 0, 0, W, H, { alpha }); gl.enable(gl.BLEND); }
  return { gl, get S() { return S; }, W, H, get frames() { return frames; }, size, into, soften, texture, pic, piece, glass, page, glow, ramp, clear, veil, rain, whole, frame, mips, blank, drop: t => gl.deleteTexture(t) };
}
