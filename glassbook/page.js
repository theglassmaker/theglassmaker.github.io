// The page's own moving parts: the shelf, the clips, the TV, the words that
// are read along, the backgrounds, the speeds and the week. The pictures and
// clips are GlassBook itself.
(() => {
  const $ = (s, from = document) => from.querySelector(s);
  const $$ = (s, from = document) => [...from.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const base = $('link[href$="glassbook.css"]').getAttribute("href").replace("glassbook.css", "");

  // A row of choices where one is on: the arrow keys move along it, as in any
  // group of radio buttons.
  function choices(group, onPick) {
    const all = $$('[role="radio"]', group);
    const pick = (b, focus) => {
      const same = b.getAttribute("aria-checked") === "true";
      all.forEach((o) => { o.setAttribute("aria-checked", String(o === b)); o.tabIndex = o === b ? 0 : -1; });
      if (focus) b.focus();
      if (!same) onPick(b);
    };
    all.forEach((b, i) => {
      b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
      b.addEventListener("click", () => pick(b));
      b.addEventListener("keydown", (e) => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        pick(all[(i + by + all.length) % all.length], true);
      });
    });
    return pick;
  }

  // A new picture on a screen: it goes in under the old one, which fades off it.
  function swap(screen, src, alt) {
    const old = $$("img", screen).filter((e) => !e.classList.contains("leaving")), next = new Image();
    next.alt = alt;
    next.src = src;
    screen.prepend(next);
    const show = () => old.forEach((o) => { o.classList.add("leaving"); setTimeout(() => o.remove(), still.matches ? 0 : 450); });
    next.decode().then(show, show);
  }

  // ---- he hops when you press him ----
  const friend = $(".scene .friend"), poke = $(".friend-button");
  if (poke) poke.addEventListener("click", () => { friend.classList.remove("hop"); void friend.offsetWidth; friend.classList.add("hop"); });

  // ---- the video ----
  const film = $(".film"), reel = $("video", film);
  $(".watch").addEventListener("click", () => { if (!reel.src) reel.src = reel.dataset.src; film.showModal(); reel.play().catch(() => {}); });
  $(".film-close").addEventListener("click", () => film.close());
  film.addEventListener("click", (e) => { if (e.target === film) film.close(); });
  film.addEventListener("close", () => reel.pause());

  // ---- the shelf ----
  const color = $(".color"), shown = $("#shown");
  let turns = 0;
  choices($(".shelf"), (b) => {
    const [ground, ink, shape] = b.dataset.page.split("|");
    for (const [k, v] of [["--ground", ground], ["--ink", ink], ["--shape", shape], ["--turn", ++turns]]) color.style.setProperty(k, v);
    color.dataset.tone = b.dataset.tone;
    color.dataset.cover = b.dataset.book;
    dispatchEvent(new Event("glassbook:tone"));
    swap(shown, `${base}shots/players/${b.dataset.book}.webp`, b.getAttribute("aria-label"));
  });

  // ---- clips: fetched as they come near, and only running while they show ----
  const near = new IntersectionObserver((seen) => seen.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    near.unobserve(target);
    target.src = target.dataset.src;
    target.load();
  }), { rootMargin: "700px 0px" });
  const showing = new IntersectionObserver((seen) => seen.forEach(({ target, isIntersecting }) => {
    if (isIntersecting && !still.matches) target.play().catch(() => {}); else target.pause();
  }), { threshold: 0.15 });
  $$("video.clip").forEach((v) => { v.muted = true; if (still.matches) v.controls = true; near.observe(v); showing.observe(v); });

  // ---- the TV ----
  const tube = $(".tube > div"), small = matchMedia("(max-width: 700px)");
  choices($(".tv .pills"), (b) => swap(tube, `${base}shots/tv/${b.dataset.tv}${small.matches ? "-s" : ""}.webp`, b.textContent));

  // ---- read along: a line at a time, at the pace somebody reads out loud ----
  const read = $(".read"), lines = $$(".lines button");
  let on = 0, k = 0, reading = false, last = 0;
  const seconds = lines.map((l) => 0.5 + l.textContent.length / 15);
  const light = () => lines.forEach((l, i) => { l.classList.toggle("on", i === on); l.classList.toggle("past", i < on); if (i === on) l.firstChild.style.setProperty("--k", k.toFixed(3)); });
  function step(now) {
    if (!reading) { last = 0; return; }
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    k += dt / seconds[on];
    if (k >= 1.12) { k = 0; on = (on + 1) % lines.length; }
    light();
    requestAnimationFrame(step);
  }
  lines.forEach((l, i) => l.addEventListener("click", () => { on = i; k = 0; light(); }));
  light();
  if (still.matches) lines.forEach((l) => l.classList.add("past"));
  else new IntersectionObserver(([e]) => { const was = reading; reading = e.isIntersecting; if (reading && !was) requestAnimationFrame(step); }, { threshold: 0.12 }).observe(read);

  // ---- the backgrounds ----
  const nook = $(".nook"), scenes = $(".scenes"), nookScreen = $("#nook-screen"), kept = {};
  let nookSeen = false, now = null;
  function under(b) {
    const id = b.dataset.nook, key = `${id}-${innerWidth > innerHeight ? "wide" : "tall"}`, moves = "moves" in b.dataset && !still.matches;
    if (!kept[key]) {
      const e = document.createElement(moves ? "video" : "img"), picture = `${base}shots/sky/${key}.webp`;
      if (moves) { e.muted = e.loop = e.playsInline = true; e.poster = picture; e.src = `${base}clips/sky-${key}.mp4`; } else { e.src = picture; e.alt = ""; }
      kept[key] = e;
      scenes.append(e);
    }
    Object.values(kept).forEach((e) => { e.classList.toggle("on", e === kept[key]); if (e.pause) { if (e === kept[key] && nookSeen) e.play().catch(() => {}); else e.pause(); } });
  }
  function dressed(b) {
    now = b;
    const [ground, ink, onInk, sheet] = b.dataset.page.split("|");
    for (const [p, v] of [["--ground", ground], ["--ink", ink], ["--on-ink", onInk], ["--sheet", sheet]]) nook.style.setProperty(p, v);
    nook.dataset.tone = b.dataset.tone;
    dispatchEvent(new Event("glassbook:tone"));
    under(b);
  }
  choices($(".nook .pills"), (b) => { dressed(b); swap(nookScreen, `${base}shots/nook/${b.dataset.nook}.webp`, b.textContent); });
  new IntersectionObserver(([e]) => { nookSeen = e.isIntersecting; if (nookSeen || now) under(now || (now = $('.nook [aria-checked="true"]'))); }, { rootMargin: "300px 0px" }).observe(nook);

  // ---- the speeds: how long nine hours are ----
  const dial = $(".dial"), hours = $(".hours");
  choices($(".speeds"), (b) => {
    const from = parseFloat(dial.textContent), to = parseFloat(b.dataset.speed), t0 = performance.now(), mins = Math.round(552 / to);
    hours.textContent = hours.dataset.says.replace("{0}", Math.floor(mins / 60)).replace("{1}", mins % 60);
    const tick = (t) => { const u = still.matches ? 1 : Math.min(1, (t - t0) / 420), v = from + (to - from) * (1 - (1 - u) ** 3); dial.textContent = `${u < 1 ? v.toFixed(2) : to}x`; if (u < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });

  // ---- the week fills up when you get to it ----
  const tubes = $(".tubes");
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { tubes.classList.add("on"); me.disconnect(); } }, { threshold: 0.35 }).observe(tubes);
})();
