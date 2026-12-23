// The page's own moving parts: the shows and skies you can pick, the clips,
// History's tubes, the icons and the video. Every clip is GlassCast itself.
(() => {
  const $ = (s, from = document) => from.querySelector(s);
  const $$ = (s, from = document) => [...from.querySelectorAll(s)];
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const base = $('link[href$="glasscast.css"]').getAttribute("href").replace("glasscast.css", "");
  const words = (() => { try { return JSON.parse($("#words").textContent); } catch (e) { return {}; } })();
  const say = (s) => words[s] || s;
  const isSea = () => root.dataset.look === "sea";

  // A row of choices where one is on: arrow keys move along it, as in any
  // group of radio buttons.
  function choices(group, onPick) {
    const all = $$('[role="radio"]', group);
    const pick = (b, focus) => {
      all.forEach((o) => { o.setAttribute("aria-checked", String(o === b)); o.tabIndex = o === b ? 0 : -1; });
      if (focus) b.focus();
      onPick(b);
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
  }

  // A new picture in a phone: it goes in under the old one, which fades off it.
  function swap(screen, make) {
    const old = $$("img, video", screen).filter((e) => !e.classList.contains("leaving"));
    const next = make();
    screen.prepend(next);
    const show = () => old.forEach((o) => {
      o.classList.add("leaving");
      setTimeout(() => o.remove(), still.matches ? 0 : 520);
    });
    if (next.tagName === "IMG" && next.decode) next.decode().then(show, show);
    else if (next.tagName === "VIDEO") { next.addEventListener("playing", show, { once: true }); setTimeout(show, 900); }
    else show();
  }

  // ---- clips: fetched as they come near, and only running while they show ----
  const nearby = new IntersectionObserver((seen) => seen.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    nearby.unobserve(target);
    target.src = target.dataset.src;
    target.load();
  }), { rootMargin: "600px 0px" });
  const running = new IntersectionObserver((seen) => seen.forEach(({ target, isIntersecting }) => {
    if (isIntersecting && !still.matches) target.play().catch(() => {});
    else target.pause();
  }), { threshold: 0.15 });
  function clip(v) {
    v.muted = true;
    if (still.matches) v.controls = true;
    nearby.observe(v);
    running.observe(v);
  }
  $$("video.clip").forEach(clip);

  // ---- Frosted and Liquid: the same scroll under both, so only the glass changes ----
  const frosted = $(".clip.frosted"), liquid = $(".clip.liquid");
  choices($(".segments"), (b) => {
    liquid.currentTime = frosted.currentTime;
    if (!still.matches) { frosted.play().catch(() => {}); liquid.play().catch(() => {}); }
    $(".screen[data-finish]").dataset.finish = b.dataset.finish;
  });

  // ---- every show in its own color ----
  // id, name, the page's color and ink, the bars' color and lit pill, and
  // whether the clock over its cover is white, and the shape behind the phone
  const SHOWS = [
    ["nine-lives", "Nine Lives", "#fbb6c2", "#4a1526", "#7a3c49", "#ffb9b7", false, "#ff98ab"],
    ["lemon-club", "Lemon Club", "#f3dc93", "#3d2c05", "#64501f", "#efd083", true, "#f8cb52"],
    ["whale-hours", "Whale Hours", "#9adff0", "#04323d", "#125a69", "#63d9f5", true, "#5fc9e6"],
    ["mushroom-club", "Mushroom Club", "#f9b3a5", "#4c170e", "#7d4a3e", "#ffbaaa", true, "#ff937c"],
    ["far-ridge", "Far Ridge", "#d9bff0", "#351650", "#5d4270", "#e3bcf6", true, "#c29cf0"],
    ["small-rockets", "Small Rockets", "#9be0c4", "#033526", "#1f5e4a", "#83dbbd", false, "#62cea1"],
    ["paper-planes", "Paper Planes", "#a5d5fb", "#08304f", "#1d5276", "#8fcdff", false, "#72bbf8"],
    ["slow-coffee", "Slow Coffee", "#ffc69f", "#4a200c", "#7d4b36", "#febaa9", false, "#ffa869"]
  ];
  const showsHere = $(".shows"), covers = $(".covers"), screen = $("#show-screen"), dock = $("#dock");
  let current = SHOWS[0];
  covers.innerHTML = SHOWS.map(([id, name], i) => `<button type="button" role="radio" aria-checked="${!i}" aria-label="${name}" data-i="${i}"><img src="${base}shots/covers/${id}.webp" alt="" width="184" height="184" loading="lazy"></button>`).join("");
  let turns = 0;
  const colored = ([, , ground, ink, bar, lit, white, shape]) => {
    showsHere.style.setProperty("--shape", shape);
    showsHere.style.setProperty("--turn", turns++);
    $(".bar", screen).classList.toggle("light", white && !isSea());
    showsHere.style.setProperty("--ground", ground);
    showsHere.style.setProperty("--ink", ink);
    dock.style.setProperty("--show-bar", bar + "9e");
    dock.style.setProperty("--show-lit", lit);
    dock.style.setProperty("--show-ink", ink);
  };
  colored(current);
  const showPicture = () => {
    const [id, name] = current, img = new Image(640, 1387), src = `${base}shots/shows/${id}.webp`, inSea = `${base}shots/sea/shows/${id}.webp`;
    img.alt = name;
    img.src = isSea() ? inSea : src;
    return img;
  };
  choices(covers, (b) => {
    if (SHOWS[b.dataset.i] === current) return;
    current = SHOWS[b.dataset.i];
    colored(current);
    swap(screen, showPicture);
  });
  addEventListener("glasscast:look", () => { colored(current); swap(screen, showPicture); });

  // ---- the sky behind the app ----
  // name, the page's ink over it, the bars' colors, moving or not, and whether the phone's clock is white
  const SKIES = [
    ["clear", "Clear Sky", "#0c2a49", "clear", false, false, "#79b7ea"],
    ["rain", "Rain", "#eaf3ff", "dusk", true, true, "#182c40"],
    ["storm", "Storm", "#eaf3ff", "dusk", true, true, "#152636"],
    ["snow", "Snow", "#14365c", "clear", true, false, "#adcbea"],
    ["sunrise", "Sunrise", "#2c2457", "sunrise", false, false, "#8aa2ff"],
    ["sunset", "Sunset", "#4a1c14", "sunset", false, false, "#e9b4a0"],
    ["lemons", "Lemon Grove", "#3d2c05", "lemon", false, false, "#fff8ec"],
    ["flowers", "Wildflowers", "#123d22", "meadow", false, false, "#fff8ec"]
  ];
  const sky = $(".sky"), scenes = $(".scenes"), skies = $(".skies"), skyScreen = $("#sky-screen"), kept = {};
  skies.innerHTML = SKIES.map(([id, name], i) => `<button type="button" role="radio" aria-checked="${!i}" data-i="${i}">${say(name)}</button>`).join("");
  function moving(src, poster) {
    const v = document.createElement("video");
    v.muted = v.loop = v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.poster = poster;
    v.src = src;
    return v;
  }
  // Two cuts of each: wide, and upright for a phone.
  const narrow = matchMedia("(max-width: 860px)");
  function scene([id, , , , moves]) {
    const cut = narrow.matches ? "tall" : "wide", key = `${id}-${cut}`;
    if (!kept[key]) {
      const picture = `${base}shots/sky/${key}.webp`, e = moves ? moving(`${base}clips/sky-${key}.mp4`, picture) : new Image();
      if (!moves) e.src = picture;
      // When it has to be cropped: keep the clouds of a sky, or the ground of a landscape.
      e.style.objectPosition = /clear|rain|storm/.test(id) ? "50% 0" : "50% 100%";
      scenes.append(e);
      kept[key] = e;
    }
    const e = kept[key];
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const k in kept) kept[k].classList.toggle("on", kept[k] === e);
    }));
    for (const k in kept) if (kept[k].pause && kept[k] !== e) kept[k].pause();
    if (moves && !still.matches && skySeen) e.play().catch(() => {});
  }
  narrow.addEventListener("change", () => { if (begun) scene(now); });
  let now = SKIES[0], skySeen = false, begun = false;
  function under(s) {
    const [id, , ink, tone, , white, ground] = s;
    now = s;
    sky.style.setProperty("--ink", ink);
    sky.style.setProperty("--on", white ? "#12263f" : "#fff");
    const busy = id === "lemons" || id === "flowers";
    sky.classList.toggle("busy", busy);
    sky.style.setProperty("--card-tint", id === "flowers" ? "rgba(208, 238, 206, .74)" : "rgba(253, 231, 150, .72)");
    sky.style.setProperty("--glass", white ? "rgba(190, 214, 240, .2)" : busy ? "rgba(60, 50, 20, .09)" : "rgba(255, 255, 255, .42)");
    scenes.style.setProperty("--ground", ground);
    $(".bar", skyScreen).classList.toggle("light", white);
    $(".home", skyScreen).style.background = white ? "#fff" : "";
    sky.dataset.tone = tone;
    scene(s);
    dispatchEvent(new Event("glasscast:tone"));
    return id;
  }
  choices(skies, (b) => {
    const s = SKIES[b.dataset.i];
    if (s === now) return;
    const id = under(s);
    swap(skyScreen, () => {
      const e = s[4] && !still.matches ? moving(`${base}clips/phone-${id}.mp4`, `${base}shots/sky/${id}.webp`) : new Image();
      if (e.tagName === "IMG") { e.src = `${base}shots/sky/${id}.webp`; e.alt = say(s[1]); }
      else e.play().catch(() => {});
      return e;
    });
  });
  new IntersectionObserver(([e]) => {
    skySeen = e.isIntersecting;
    if (skySeen && !begun) { begun = true; under(now); }
    $$("video", sky).forEach((v) => { if (skySeen && (v.closest(".screen") || v.classList.contains("on"))) v.play().catch(() => {}); else v.pause(); });
  }, { rootMargin: "300px 0px" }).observe(sky);

  // ---- History's tubes: a week, each day in the colors of what was played ----
  const WEEK = [
    [34, ["#0f9fb6", "#c98f5a"], "whale-hours"],
    [96, ["#f0708a", "#c98f5a", "#8f6fd0"], "slow-coffee"],
    [52, ["#2fb38c", "#4fb6d6"], "small-rockets"],
    [74, ["#13a3b5", "#ef7f92"], "paper-planes"],
    [42, ["#b9a044", "#7d62c4", "#f39b7c"], "lemon-club"],
    [88, ["#7d62c4", "#ef7f92"], "far-ridge"],
    [63, ["#f0785f", "#2fb38c"], "mushroom-club"]
  ];
  const tubes = $(".tubes");
  tubes.innerHTML = WEEK.map(([h, colors, who], i) => `<div class="tube" style="--h:${h * 0.86}%;--i:${i};--top:${colors[0]};--x:${i * 23}px"><i>${colors.map((c, k) => `<b style="--f:${colors.length - k};background:${c}"></b>`).join("")}</i><img src="${base}shots/covers/${who}.webp" alt="" loading="lazy"></div>`).join("");
  new IntersectionObserver((seen, me) => {
    if (seen.some((s) => s.isIntersecting)) { tubes.classList.add("on"); me.disconnect(); }
  }, { threshold: 0.4 }).observe(tubes);

  // ---- the icons ----
  const ICONS = ["liquid_glass", "prism", "clear", "dark", "graphite", "ocean", "ember", "emerald", "original", "midnight", "paper", "sea_glass", "pebble", "shore", "tide", "lagoon", "rose", "amber", "mint"];
  $(".icons").innerHTML = ICONS.map((n) => `<img src="${base}shots/icons/${n}.webp" alt="" width="144" height="144" loading="lazy">`).join("");

  // ---- the video ----
  const film = $("dialog.film"), movie = $("video", film);
  $("[data-film]").addEventListener("click", () => {
    if (!movie.src) movie.src = base + "clips/glasscast-2.7.mp4";
    film.showModal();
    movie.play().catch(() => {});
  });
  const shut = () => { movie.pause(); film.close(); };
  $(".film-close").addEventListener("click", shut);
  film.addEventListener("click", (e) => { if (e.target === film) shut(); });
  film.addEventListener("close", () => movie.pause());
})();
