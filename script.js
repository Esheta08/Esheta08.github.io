(() => {
  const root = document.documentElement;
  root.classList.remove("no-js");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- cursor spotlight ---------- */
  const spot = document.querySelector(".spotlight");
  if (spot && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let tx = innerWidth / 2, ty = innerHeight / 3, x = tx, y = ty, raf = 0;
    const draw = () => {
      x += (tx - x) * (reduce ? 1 : 0.18);
      y += (ty - y) * (reduce ? 1 : 0.18);
      spot.style.setProperty("--sx", `${x.toFixed(1)}px`);
      spot.style.setProperty("--sy", `${y.toFixed(1)}px`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(draw) : 0;
    };
    window.addEventListener("pointermove", (e) => {
      tx = e.clientX; ty = e.clientY;
      spot.classList.add("is-on");
      if (!raf) raf = requestAnimationFrame(draw);
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => spot.classList.remove("is-on"));
  }

  /* ---------- typed command ---------- */
  const typed = document.querySelector(".typed");
  if (typed) {
    const text = typed.dataset.text;
    if (reduce) {
      typed.textContent = text;
    } else {
      let i = 0;
      const tick = () => {
        typed.textContent = text.slice(0, ++i);
        if (i < text.length) setTimeout(tick, 45 + Math.random() * 55);
      };
      setTimeout(tick, 900);
    }
  }

  /* ---------- nav ---------- */
  const nav = document.getElementById("nav");
  const links = [...document.querySelectorAll(".nav ul a")];
  const toggle = nav.querySelector(".nav__toggle");
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  links.forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("click", (e) => { if (!nav.contains(e.target)) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); toggle.focus(); } });
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${e.target.id}`));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((a) => { const s = document.querySelector(a.getAttribute("href")); if (s) spy.observe(s); });

  /* ---------- reveal on scroll ---------- */
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); reveal.unobserve(e.target); }
    });
  }, { threshold: 0.06 });
  document.querySelectorAll(".reveal").forEach((el) => reveal.observe(el));

  /* ---------- demo videos: play in view, click opens a larger view ---------- */
  const controllers = new Map();
  document.querySelectorAll("[data-media]").forEach((box) => {
    const video = box.querySelector("video");
    const btn = box.querySelector(".media__play");
    const state = { userPaused: false };
    const play = () => {
      state.userPaused = false;
      video.preload = "auto";
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    };
    const pause = () => { state.userPaused = true; video.pause(); };
    video.addEventListener("play", () => { box.classList.add("is-playing"); syncPlayer(); });
    video.addEventListener("pause", () => { box.classList.remove("is-playing"); syncPlayer(); });
    box.addEventListener("click", () => openVideo(box.closest(".project")));
    if (!reduce) {
      new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && e.intersectionRatio > 0.5) { if (!state.userPaused) { video.preload = "auto"; const p = video.play(); if (p && p.catch) p.catch(() => {}); } }
          else if (!video.paused) video.pause();
        });
      }, { threshold: [0, 0.5, 1] }).observe(box);
    }
    controllers.set(box.closest(".project"), { video, play, pause, state });
  });

  /* ---------- track headers: waveform + length (reading time) ---------- */
  const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
  const waves = new Map();
  document.querySelectorAll(".project[data-track]").forEach((art, k) => {
    const wave = art.querySelector(".wave");
    if (!wave) return;
    let seed = 7 + k * 131;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = 64, bars = [];
    for (let i = 0; i < n; i++) {
      const env = 0.35 + 0.65 * Math.sin(Math.PI * (i + 0.5) / n);
      const b = document.createElement("i");
      b.style.height = `${Math.round((0.18 + 0.82 * rnd()) * env * 100)}%`;
      wave.appendChild(b); bars.push(b);
    }
    const time = art.querySelector(".track-head__time");
    const w = { bars, time, lit: -1 };
    waves.set(art, w);
    const c = controllers.get(art);
    if (!c) { time.textContent = "stills only"; art.querySelector(".track-head").classList.add("is-still"); return; }
    const v = c.video;
    const paint = () => {
      const d = v.duration;
      if (!d || !isFinite(d)) { time.textContent = "0:00"; return; }
      const p = Math.min(1, v.currentTime / d);
      const lit = Math.round(p * bars.length);
      if (lit !== w.lit) { w.lit = lit; bars.forEach((b, i) => b.classList.toggle("on", i < lit)); }
      time.textContent = `${fmt(v.currentTime)} / ${fmt(d)}`;
    };
    ["timeupdate", "loadedmetadata", "seeked", "durationchange"].forEach((ev) => v.addEventListener(ev, paint));
    v.preload = "metadata";
    paint();
  });

  /* ---------- tracklist: equalizer on the current track ---------- */
  const trackLinks = [...document.querySelectorAll(".track")];
  trackLinks.forEach((a) => {
    const eq = document.createElement("span");
    eq.className = "eq"; eq.setAttribute("aria-hidden", "true");
    eq.innerHTML = "<i></i><i></i><i></i>";
    a.querySelector(".track__no").appendChild(eq);
  });

  /* ---------- now playing bar ---------- */
  const player = document.getElementById("player");
  const tracks = [...document.querySelectorAll(".project[data-track]")];
  const projects = document.getElementById("projects");
  let current = null;
  function syncPlayer() {
    if (!player || !current) return;
    const c = controllers.get(current);
    const playing = !!(c && !c.video.paused);
    player.classList.toggle("is-playing", playing);
    const main = player.querySelector('[data-act="play"]');
    main.setAttribute("aria-disabled", c ? "false" : "true");
    main.setAttribute("aria-label", c ? (playing ? "Pause demo" : "Play demo") : "No demo for this track");
  }
  if (player && tracks.length) {
    player.hidden = false;
    const no = player.querySelector(".player__no");
    const title = player.querySelector(".player__title");
    const bar = player.querySelector(".player__bar i");
    let ticking = false;
    const update = () => {
      ticking = false;
      const mid = window.innerHeight * 0.5;
      const pr = projects.getBoundingClientRect();
      const first = tracks[0].getBoundingClientRect();
      const show = first.top < window.innerHeight * 0.65 && pr.bottom > window.innerHeight * 0.55;
      player.classList.toggle("is-shown", show);
      document.body.classList.toggle("is-listening", show);
      let t = tracks.find((a) => { const r = a.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
      if (!t) t = mid < first.top ? tracks[0] : tracks[tracks.length - 1];
      if (t !== current) {
        current = t;
        trackLinks.forEach((l) => l.classList.toggle("is-current", l.getAttribute("href") === `#${t.id}`));
        no.textContent = t.dataset.track;
        title.textContent = t.querySelector(".project__title").textContent;
        syncPlayer();
      }
      const r = t.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
      bar.style.width = `${(p * 100).toFixed(1)}%`;
    };
    const onScroll = () => {
      nav.classList.toggle("is-scrolled", window.scrollY > 20);
      if (window.scrollY < window.innerHeight * 0.4) links.forEach((l) => l.classList.remove("is-active"));
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
        setTimeout(() => { if (ticking) update(); }, 120);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    player.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn || !current) return;
      const i = tracks.indexOf(current);
      if (btn.dataset.act === "prev") (tracks[i - 1] || tracks[0]).scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      if (btn.dataset.act === "next") (tracks[i + 1] || document.getElementById("contact")).scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      if (btn.dataset.act === "play") {
        const c = controllers.get(current);
        if (c) c.video.paused ? c.play() : c.pause();
      }
    });
  } else {
    window.addEventListener("scroll", () => nav.classList.toggle("is-scrolled", window.scrollY > 20), { passive: true });
  }

  /* ---------- lightbox ---------- */
  const lb = document.getElementById("lightbox");
  const lbImg = lb.querySelector("img");
  const lbCap = lb.querySelector("figcaption");
  const lbVid = lb.querySelector(".lightbox__video");
  let lastFocus = null;
  let videoFrom = null;
  const open = (src, caption, alt) => {
    lastFocus = document.activeElement;
    lbVid.hidden = true; lbImg.hidden = false;
    lbImg.src = src;
    lbImg.alt = alt || caption || "";
    lbCap.textContent = caption || "";
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    lb.querySelector(".lightbox__close").focus();
  };
  function openVideo(art) {
    const c = controllers.get(art);
    if (!c) return;
    lastFocus = document.activeElement;
    videoFrom = c;
    const src = c.video.currentSrc || c.video.querySelector("source").src;
    const start = c.video.currentTime || 0;
    c.state.userPaused = true;
    c.video.pause();
    lbImg.hidden = true; lbImg.removeAttribute("src");
    lbVid.hidden = false;
    lbVid.src = src;
    lbVid.addEventListener("loadedmetadata", () => { lbVid.currentTime = start; }, { once: true });
    const p = lbVid.play(); if (p && p.catch) p.catch(() => {});
    lbCap.textContent = `${art.dataset.track} · ${art.querySelector(".project__title").textContent} — demo`;
    lb.setAttribute("aria-label", "Demo video");
    lb.hidden = false;
    document.body.style.overflow = "hidden";
    lb.querySelector(".lightbox__close").focus();
  }
  const close = () => {
    lb.hidden = true;
    document.body.style.overflow = "";
    lbImg.removeAttribute("src");
    if (videoFrom) {
      const c = videoFrom; videoFrom = null;
      const t = lbVid.currentTime;
      lbVid.pause(); lbVid.removeAttribute("src"); lbVid.load();
      if (t) c.video.currentTime = t;
      c.play();
    }
    lb.setAttribute("aria-label", "Screenshot");
    if (lastFocus) lastFocus.focus();
  };
  lbVid.addEventListener("click", (e) => e.stopPropagation());
  document.querySelectorAll(".thumb").forEach((t) => {
    t.addEventListener("click", () => open(t.dataset.full, t.dataset.caption, t.querySelector("img")?.alt));
  });
  lb.addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) close(); });
})();
