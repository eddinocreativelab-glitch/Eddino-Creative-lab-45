/*
 * EDDINO CREATIVE LAB - SITE SCRIPT (readable, safe to edit)
 * ===========================================================
 * Same animations as the 2025 site, made light:
 *   - titles that rise word by word, cards that appear on scroll, parallax
 *   - 3D logo, 3D pencil and 3D play button (assets/js/scene3d.js, loaded after the page
 *     is ready, on computers only; phones get still pictures of the same objects)
 *   - glass cards that tilt toward the mouse, magnetic buttons, click ripples,
 *     custom cursor, water ripples on click, spheres that react to the mouse
 *   - smooth page transitions (when the site is online), language and dark mode
 * Nothing runs in a loop when nothing moves.
 * Text: content.js. Settings: config.js.
 */
(function () {
  "use strict";

  var D = document, H = D.documentElement, W = window;
  var C = W.EDDINO_CONTENT || {};
  var CFG = W.EDDINO_CONFIG || {};
  var mq = function (q) { return !!(W.matchMedia && W.matchMedia(q).matches); };
  var REDUCE = mq("(prefers-reduced-motion: reduce)");
  var FINE = mq("(pointer: fine)");
  var DESKTOP = W.matchMedia ? W.matchMedia("(min-width: 861px)") : { matches: true };
  var CONN = navigator.connection || {};
  var LITE = !!CONN.saveData || /(^|-)2g$/.test(CONN.effectiveType || "");
  var CAN_ROUTE = /^https?:$/.test(location.protocol) && !!(W.fetch && W.history && history.pushState && W.DOMParser);
  var SCRIPT = D.currentScript || D.querySelector('script[src$="assets/js/site.js"]');
  var ROOT = new URL("../../", SCRIPT.src).href; // the site folder, as a full address
  var ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  /* ---------- helpers ---------- */
  function lang() { return H.lang === "fr" ? "fr" : "en"; }
  function get(obj, path) { return String(path).split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj); }
  function t(path) { var v = get(C[lang()], path); if (v === undefined) v = get(C.en, path); return v === undefined ? "" : v; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plain(s) { return String(s).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); }
  function each(sel, fn, root) { Array.prototype.forEach.call((root || D).querySelectorAll(sel), fn); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function track(name, params) { try { if (typeof W.gtag === "function") W.gtag("event", name, params || {}); } catch (e) {} }
  function page() { return D.body.getAttribute("data-page") || "home"; }
  function formatDate(iso) {
    var d = new Date(iso + "T12:00:00");
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString(lang() === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  }
  var scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise(function (ok, ko) {
      var s = D.createElement("script"); s.src = src; s.async = false; s.onload = ok; s.onerror = ko; D.head.appendChild(s);
    });
    return scripts[src];
  }

  /* ---------- clean addresses (/about, not /about.html) ---------- */
  var FILE = location.protocol === "file:";
  // Address of a page: "about" online, "about.html" when the site is opened from the folder
  function pageUrl(name) {
    if (name === "index") return FILE ? "index.html" : "";
    if (name === "blog") return FILE ? "blog/index.html" : "blog/";
    return name + (FILE ? ".html" : "");
  }
  // Opened from the folder: links are written without .html, so add it back when one is clicked
  function fileHref(h) {
    var m = h.match(/^([^?#]*)([?#].*)?$/), path = m[1], rest = m[2] || "";
    if (!path || /\/$/.test(path) || path === ".") return path.replace(/\.$/, "") + "index.html" + rest;
    if (/\/[^\/.]+$|^[^\/.]+$/.test(path)) return path + ".html" + rest;
    return h;
  }
  if (FILE) D.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var h = a.getAttribute("href");
    if (!h || /^(mailto:|tel:|https?:|#|javascript:)/.test(h)) return;
    var fixed = fileHref(h.replace(/^file:\/\//, "")), abs = /^file:/.test(h);
    a.setAttribute("href", abs ? "file://" + fixed : fixed);
  }, true);
  // Online: show /about instead of /about.html in the address bar
  if (!FILE && /\.html$/.test(location.pathname) && W.history && history.replaceState) {
    history.replaceState(history.state, "", location.pathname.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "") + location.search + location.hash);
  }

  /* ---------- old links (#/about ...) from the previous site ---------- */
  (function () {
    var m = location.hash.match(/^#\/(about|services|approach|contact|presentation|blog)\/?$/);
    if (m) location.replace(ROOT + pageUrl({ about: "about", services: "approach", approach: "approach", contact: "contact", presentation: "work", blog: "blog" }[m[1]]));
  })();

  /* ---------- settings from config.js ---------- */
  function applyConfig(root) {
    var wa = CFG.whatsappNumber ? "https://wa.me/" + CFG.whatsappNumber : "";
    each("[data-wa]", function (a) { if (wa) a.href = wa; else a.hidden = true; }, root);
    each("[data-wa-text]", function (el) { el.textContent = CFG.whatsappDisplay || ""; }, root);
    if (CFG.email) {
      each("[data-mail]", function (a) { a.href = "mailto:" + CFG.email; }, root);
      each("[data-mail-text]", function (el) { el.textContent = CFG.email; }, root);
    }
    each("[data-social]", function (a) { var u = (CFG.social || {})[a.getAttribute("data-social")]; if (u) a.href = u; else a.hidden = true; }, root);
  }

  /* ---------- titles split into words (same as before) ---------- */
  var LETTER = /[A-Za-zÀ-ÿ]/;
  function splitHTML(str, blurLast) {
    var parts = String(str).split(/(<[^>]+>)/).map(function (s) {
      if (s === "<blur>" || s === "</blur>") return { marker: s === "<blur>" };
      if (!s || s.charAt(0) === "<") return { raw: s };
      return { tokens: s.split(/(\s+)/) };
    });
    var last = null;
    parts.forEach(function (p, a) { if (p.tokens) p.tokens.forEach(function (tok, c) { if (tok.trim() && LETTER.test(tok)) last = a + ":" + c; }); });
    var inBlur = false;
    return parts.map(function (p, a) {
      if (p.marker !== undefined) { inBlur = p.marker; return ""; }
      if (p.raw !== undefined) return p.raw;
      return p.tokens.map(function (tok, c) {
        if (!tok.trim()) return tok;
        return '<span class="w"><span class="wi">' + tok + "</span></span>";
      }).join("");
    }).join("");
  }
  function splitTitles(root) {
    each("[data-split]", function (el) {
      var key = el.getAttribute("data-i18n");
      var raw = key ? t(key) : (el.getAttribute("data-raw") || el.innerHTML);
      if (!key && !el.getAttribute("data-raw")) el.setAttribute("data-raw", raw);
      el.innerHTML = splitHTML(raw, el.hasAttribute("data-blur-last"));
      el.setAttribute("aria-label", plain(raw.replace(/<\/?blur>/g, "")));
      each(".wi", function (w, i) { w.style.setProperty("--i", i); }, el);
      el.classList.add("is-split");
    }, root);
  }
  function playTitles(root) {
    each("[data-split]", function (el) { el.classList.remove("split-in"); void el.offsetWidth; el.classList.add("split-in"); }, root);
  }

  /* ---------- language ---------- */
  function applyText(root) {
    var dict = C[lang()] || C.en || {};
    each("[data-i18n]", function (el) {
      if (el.hasAttribute("data-split")) return;
      var key = el.getAttribute("data-i18n"), v = get(dict, key);
      if (v === undefined) v = get(C.en, key);
      if (typeof v === "string" && el.innerHTML !== v) el.innerHTML = v;
    }, root);
    each("[data-i18n-attr]", function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var i = pair.indexOf(":"); if (i < 0) return;
        var v = t(pair.slice(i + 1).trim());
        if (typeof v === "string" && v) el.setAttribute(pair.slice(0, i).trim(), plain(v));
      });
    }, root);
    splitTitles(root);
  }
  function applyMeta() {
    var p = page();
    if (p === "post") {
      var mt = D.querySelector('meta[name="post-title' + (lang() === "fr" ? "-fr" : "") + '"]');
      if (mt && mt.content) D.title = mt.content + " | Eddino Creative Lab";
    } else {
      var title = t("meta." + p + ".title");
      if (title) D.title = title;
      var desc = t("meta." + p + ".description"), md = D.querySelector('meta[name="description"]');
      if (desc && md) md.setAttribute("content", desc);
    }
    each("[data-lang]", function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang())); });
  }
  var pageRenderers = []; // things drawn from content.js on the current page (redrawn on language change)
  function setLang(l) {
    if (l === lang()) return;
    H.lang = l;
    try { localStorage.setItem("eddino-lang", l); } catch (e) {}
    applyText(D);
    applyMeta();
    pageRenderers.forEach(function (fn) { fn(true); });
    playTitles(main);
    movePill(true);
    track("language_switch", { language: l });
  }
  each("[data-lang]", function (b) { b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); }); });

  /* ---------- light / dark mode ---------- */
  var logo3d = null;
  var themeBtn = D.querySelector(".theme-toggle");
  function theme() { return H.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  function setTheme(v) {
    H.setAttribute("data-theme", v);
    try { localStorage.setItem("eddino-theme-v2", v); } catch (e) {}
    if (themeBtn) themeBtn.setAttribute("aria-pressed", String(v === "dark"));
    var tc = D.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute("content", v === "dark" ? "#0c0a10" : "#f2efeb");
    if (logo3d) logo3d.setTheme(v);
  }
  if (themeBtn) {
    themeBtn.setAttribute("aria-pressed", String(theme() === "dark"));
    themeBtn.addEventListener("click", function () { setTheme(theme() === "dark" ? "light" : "dark"); track("theme_switch", { theme: theme() }); });
  }

  /* ---------- top bar: sliding pill under the current page ---------- */
  var nav = D.getElementById("nav"), pill = D.querySelector(".nav-pill");
  function movePill(instant) {
    if (!pill) return;
    var p = page(); if (p === "post") p = "blog";
    var active = null;
    each(".nav-links a", function (a) {
      var on = a.getAttribute("data-route") === p;
      a.classList.toggle("active", on);
      if (on) { a.setAttribute("aria-current", "page"); active = a; } else a.removeAttribute("aria-current");
    });
    pill.classList.toggle("no-anim", !!instant);
    if (!active) { pill.style.width = "0px"; return; }
    pill.style.transform = "translateX(" + active.offsetLeft + "px)";
    pill.style.width = active.offsetWidth + "px";
    if (instant) { void pill.offsetWidth; pill.classList.remove("no-anim"); }
  }
  W.addEventListener("resize", function () { movePill(true); }, { passive: true });
  if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { movePill(true); });

  /* ---------- scroll: top bar, background blobs, parallax, 3D logo pause ---------- */
  var blobs = D.querySelectorAll(".bg-blobs span");
  var sceneEl = D.getElementById("scene");
  var parallaxItems = [], parallaxVisible = new Set(), parallaxIO = null, scrollTick = false;
  function onScroll() {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(updateScroll);
  }
  function updateScroll() {
    scrollTick = false;
    var y = W.scrollY || 0, vh = W.innerHeight;
    if (nav) nav.classList.toggle("is-scrolled", y > 40);
    if (!REDUCE) Array.prototype.forEach.call(blobs, function (b, i) { b.style.translate = "0 " + (-y * (0.08 + i * 0.04)).toFixed(1) + "px"; });
    if (logo3d) { var away = y > vh * 0.6; logo3d.setPaused(away); sceneEl && sceneEl.classList.toggle("is-away", away); }
    parallaxVisible.forEach(function (item) { item.target = item.calc(vh); });
    startParallax();
  }
  var parallaxRunning = false;
  function startParallax() { if (!parallaxRunning && parallaxVisible.size) { parallaxRunning = true; requestAnimationFrame(stepParallax); } }
  function stepParallax() {
    var moving = false;
    parallaxVisible.forEach(function (item) {
      var d = item.target - item.cur;
      if (Math.abs(d) > 0.0005) { item.cur += d * item.k; moving = true; } else item.cur = item.target;
      item.apply(item.cur);
    });
    if (moving) requestAnimationFrame(stepParallax); else parallaxRunning = false;
  }
  function progress(el, vh, offset) {
    var r = el.getBoundingClientRect();
    var top = r.top - (offset || 0);
    return clamp((vh - top) / (vh + r.height), 0, 1);
  }
  function bindParallax(root) {
    if (REDUCE) return;
    if (!parallaxIO && "IntersectionObserver" in W) {
      parallaxIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var item = e.target.__px; if (!item) return;
          if (e.isIntersecting) { parallaxVisible.add(item); item.target = item.calc(W.innerHeight); startParallax(); }
          else parallaxVisible.delete(item);
        });
      }, { rootMargin: "120px 0px" });
    }
    each("[data-speed]", function (el) {
      var s = parseFloat(el.getAttribute("data-speed") || 0.1);
      var item = { cur: 0, target: 0, k: 0.12 };
      item.calc = function (vh) { return progress(el, vh, (-90 + 180 * item.cur) * s); };
      item.apply = function (p) { el.style.transform = "translate3d(0," + ((-90 + 180 * p) * s).toFixed(2) + "px,0)"; };
      item.cur = item.target = item.calc(W.innerHeight); item.apply(item.cur);
      el.__px = item; parallaxItems.push(item); if (parallaxIO) parallaxIO.observe(el);
    }, root);
    each("[data-3d]", function (el) {
      var item = { cur: 0, target: 0, k: 0.1 };
      item.calc = function (vh) { return progress(el, vh); };
      item.apply = function (p) { el.style.transform = "perspective(1200px) rotateX(" + (7 - 9 * p).toFixed(2) + "deg) rotateY(" + (-6 + 9 * p).toFixed(2) + "deg)"; };
      item.cur = item.target = item.calc(W.innerHeight); item.apply(item.cur);
      el.__px = item; parallaxItems.push(item); if (parallaxIO) parallaxIO.observe(el);
    }, root);
    each("img[data-zoom]", function (el) {
      var item = { cur: 0, target: 0, k: 1 };
      item.calc = function (vh) { return progress(el, vh); };
      item.apply = function (p) { if (!el.closest("[data-hover-zoom]:hover")) el.style.transform = "scale(" + (1.08 - 0.08 * p).toFixed(4) + ")"; };
      item.cur = item.target = item.calc(W.innerHeight); item.apply(item.cur);
      el.__px = item; parallaxItems.push(item); if (parallaxIO) parallaxIO.observe(el);
    }, root);
  }
  function unbindParallax() {
    if (parallaxIO) parallaxIO.disconnect();
    parallaxItems = []; parallaxVisible.clear();
  }
  W.addEventListener("scroll", onScroll, { passive: true });
  W.addEventListener("resize", onScroll, { passive: true });

  /* ---------- reveal on scroll ---------- */
  var revealIO = null;
  function bindReveal(root, instant) {
    var items = root.querySelectorAll("[data-reveal]:not(.is-in)");
    Array.prototype.forEach.call(items, function (el) {
      var d = parseFloat(el.getAttribute("data-delay") || 0);
      if (d) el.style.setProperty("--d", d + "s");
    });
    if (instant || REDUCE || !("IntersectionObserver" in W)) { Array.prototype.forEach.call(items, function (el) { el.classList.add("is-in"); }); return; }
    if (!revealIO) revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); revealIO.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    Array.prototype.forEach.call(items, function (el) { revealIO.observe(el); });
  }

  /* ---------- tilt, magnetic, ripple, hover zoom ---------- */
  var tilting = new Set(), tiltRunning = false, lastTiltT = 0;
  function stepTilt(now) {
    var dt = Math.min((now - (lastTiltT || now)) / 1000, 0.05); lastTiltT = now;
    tilting.forEach(function (st) {
      var k = 1 - Math.exp(-dt * (st.on ? 7 : 4.5));
      st.rx += (st.trx - st.rx) * k; st.ry += (st.try - st.ry) * k; st.s += (st.ts - st.s) * k; st.z += (st.tz - st.z) * k;
      var done = !st.on && Math.abs(st.rx) + Math.abs(st.ry) < 0.01 && Math.abs(st.s - 1) < 0.0005;
      if (done) { st.el.style.transform = ""; tilting.delete(st); return; }
      st.el.style.transform = "perspective(1100px) rotateX(" + st.rx.toFixed(3) + "deg) rotateY(" + st.ry.toFixed(3) + "deg) translateZ(" + st.z.toFixed(2) + "px) scale(" + st.s.toFixed(4) + ")";
    });
    if (tilting.size) requestAnimationFrame(stepTilt); else { tiltRunning = false; lastTiltT = 0; }
  }
  function bindTilt(root) {
    if (!FINE || REDUCE) return;
    each("[data-tilt]", function (el) {
      if (el.__tilt) return;
      var amt = parseFloat(el.getAttribute("data-tilt") || 8);
      var st = el.__tilt = { el: el, rx: 0, ry: 0, s: 1, z: 0, trx: 0, try: 0, ts: 1, tz: 0, on: false };
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--my", (y * 100).toFixed(1) + "%"); el.style.setProperty("--hover", 1);
        st.on = true; st.trx = (0.5 - y) * amt; st.try = (x - 0.5) * amt; st.ts = 1.015; st.tz = 14;
        tilting.add(st); if (!tiltRunning) { tiltRunning = true; requestAnimationFrame(stepTilt); }
      });
      el.addEventListener("pointerleave", function () {
        el.style.setProperty("--hover", 0);
        st.on = false; st.trx = st.try = 0; st.ts = 1; st.tz = 0;
        tilting.add(st); if (!tiltRunning) { tiltRunning = true; requestAnimationFrame(stepTilt); }
      });
    }, root);
  }
  function bindMagnetic(root) {
    if (!FINE || REDUCE) return;
    each("[data-magnetic]", function (el) {
      if (el.__mag) return; el.__mag = true;
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.classList.remove("is-releasing");
        el.style.translate = ((e.clientX - (r.left + r.width / 2)) * 0.28).toFixed(1) + "px " + ((e.clientY - (r.top + r.height / 2)) * 0.38).toFixed(1) + "px";
      });
      el.addEventListener("pointerleave", function () { el.classList.add("is-releasing"); el.style.translate = "0px 0px"; });
    }, root);
  }
  function bindRipple(root) {
    each(".btn", function (el) {
      if (el.__rip) return; el.__rip = true;
      el.addEventListener("pointerdown", function (e) {
        var r = el.getBoundingClientRect(), s = D.createElement("span");
        s.className = "ripple"; s.style.left = (e.clientX - r.left) + "px"; s.style.top = (e.clientY - r.top) + "px";
        el.appendChild(s); s.addEventListener("animationend", function () { s.remove(); });
      });
    }, root);
  }
  var cursor = D.querySelector(".cursor");
  function bindHoverZoom(root) {
    if (!FINE || REDUCE) return;
    each("[data-hover-zoom]", function (el) {
      var img = el.querySelector("img"); if (!img) return;
      el.addEventListener("pointerenter", function () { if (cursor) cursor.classList.add("as-name"); });
      el.addEventListener("pointerleave", function () { if (cursor) cursor.classList.remove("as-name"); img.style.transform = ""; });
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        img.style.transform = "scale(1.12) translate(" + (-x * 6).toFixed(2) + "%," + (-y * 6).toFixed(2) + "%)";
      });
    }, root);
  }

  /* ---------- cursor (mouse only) ---------- */
  (function () {
    if (!cursor || !FINE || REDUCE) return;
    H.classList.add("has-cursor");
    var dot = cursor.querySelector(".cursor-dot"), ring = cursor.querySelector(".cursor-ring");
    /* Same feel as before: the ring follows lazily, and stretches in the direction it travels
       (squeezing sideways) when the mouse moves fast, then goes back to round. */
    var LAG = 0.22, STRETCH = 0.035, MAX_STRETCH = 0.5, SQUEEZE = 0.45;
    var x = W.innerWidth / 2, y = W.innerHeight / 2, rx = x, ry = y, px = x, py = y;
    var speed = 0, angle = 0, stretch = 0, running = false;
    function step() {
      rx += (x - rx) * LAG; ry += (y - ry) * LAG;
      var vx = rx - px, vy = ry - py; px = rx; py = ry;
      var moved = Math.sqrt(vx * vx + vy * vy);
      speed += (moved - speed) * 0.25;
      if (moved > 0.5) angle = Math.atan2(vy, vx) * 180 / Math.PI;
      stretch += (Math.min(speed * STRETCH, MAX_STRETCH) - stretch) * 0.2;
      cursor.style.transform = "translate3d(" + rx.toFixed(1) + "px," + ry.toFixed(1) + "px,0)";
      dot.style.transform = "translate3d(" + (x - rx).toFixed(1) + "px," + (y - ry).toFixed(1) + "px,0)";
      ring.style.rotate = angle.toFixed(1) + "deg";
      ring.style.scale = (1 + stretch).toFixed(3) + " " + (1 - stretch * SQUEEZE).toFixed(3);
      /* keep going only while something still moves, then rest */
      if (Math.abs(x - rx) + Math.abs(y - ry) > 0.2 || stretch > 0.002) requestAnimationFrame(step);
      else { running = false; ring.style.scale = "1 1"; }
    }
    W.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY; cursor.classList.add("on");
      if (!running) { running = true; requestAnimationFrame(step); }
    }, { passive: true });
    D.addEventListener("pointerleave", function () { cursor.classList.remove("on"); });
    W.addEventListener("pointerover", function (e) {
      var tg = e.target;
      cursor.classList.toggle("hover", !!(tg.closest && tg.closest("a, button, input, select, textarea, label, summary, [data-tilt], [data-magnetic]")));
    }, { passive: true });
  })();

  /* ---------- spheres that drift away from the mouse ---------- */
  (function () {
    if (!FINE || REDUCE) return;
    var px = 0, py = 0, tick = false;
    W.addEventListener("pointermove", function (e) {
      px = e.clientX / Math.max(W.innerWidth, 1) - 0.5; py = e.clientY / Math.max(W.innerHeight, 1) - 0.5;
      if (tick) return; tick = true;
      requestAnimationFrame(function () {
        tick = false;
        each("[data-depth]", function (o) {
          var d = parseFloat(o.getAttribute("data-depth") || 0), extra = o.classList.contains("orb-b") ? 70 : 0;
          o.style.setProperty("--dx", (px * d * 40 - px * extra).toFixed(1) + "px");
          o.style.setProperty("--dy", (py * d * 30 - py * extra).toFixed(1) + "px");
          if (extra) { o.style.setProperty("--hx", (34 + px * 28).toFixed(1) + "%"); o.style.setProperty("--hy", (28 + py * 28).toFixed(1) + "%"); }
        }, main);
      });
    }, { passive: true });
  })();

  /* ---------- water ripples on click (computer only, runs only after a click) ---------- */
  (function () {
    var cv = D.getElementById("water");
    if (!cv || REDUCE || !FINE || !DESKTOP.matches) return;
    var ctx = cv.getContext("2d"), CELL = 6, DAMP = 0.96, w = 0, h = 0, a, b, img, px, frames = 0, running = false;
    function size() {
      w = Math.ceil(W.innerWidth / CELL); h = Math.ceil(W.innerHeight / CELL);
      cv.width = w; cv.height = h; a = new Float32Array(w * h); b = new Float32Array(w * h);
      img = ctx.createImageData(w, h); px = img.data;
    }
    function drop(cx, cy, r, s) {
      var x0 = Math.max(1, Math.floor(cx - r)), x1 = Math.min(w - 2, Math.ceil(cx + r)), y0 = Math.max(1, Math.floor(cy - r)), y1 = Math.min(h - 2, Math.ceil(cy + r));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var d = Math.hypot(x - cx, y - cy); if (d <= r) a[y * w + x] += s * 0.5 * (1 + Math.cos(Math.PI * d / r)); }
    }
    function sim() {
      for (var y = 1; y < h - 1; y++) { var row = y * w; for (var x = 1; x < w - 1; x++) { var i = row + x; b[i] = ((a[i - 1] + a[i + 1] + a[i - w] + a[i + w]) * 0.5 - b[i]) * DAMP; } }
      var tmp = a; a = b; b = tmp;
    }
    function draw() {
      for (var y = 1; y < h - 1; y++) {
        var row = y * w;
        for (var x = 1; x < w - 1; x++) {
          var i = row + x, s = ((a[i + 1] - a[i - 1]) * 0.7 + (a[i + w] - a[i - w])) * 1000, o = i * 4;
          if (s > 0) { px[o] = 255; px[o + 1] = 255; px[o + 2] = 255; px[o + 3] = s > 255 ? 255 : s * 0.35; }
          else { px[o] = 30; px[o + 1] = 0; px[o + 2] = 50; var q = -s * 0.25; px[o + 3] = q > 255 ? 255 : q; }
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    function step() {
      if (frames <= 0) { ctx.clearRect(0, 0, w, h); a.fill(0); b.fill(0); running = false; return; }
      frames--; sim(); sim(); draw(); requestAnimationFrame(step);
    }
    W.addEventListener("pointerdown", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (!w || cv.width !== Math.ceil(W.innerWidth / CELL)) size();
      drop(e.clientX / CELL, e.clientY / CELL, 3, -0.25);
      frames = 300;
      if (!running) { running = true; requestAnimationFrame(step); }
    }, { passive: true });
    W.addEventListener("resize", function () { if (w) size(); }, { passive: true });
  })();

  /* ---------- 3D (computer only, loaded after the page is ready) ---------- */
  var three = null, threeLoading = null, objects = [];
  function webgl() { try { var c = D.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } }
  var USE_3D = DESKTOP.matches && !LITE && webgl();
  function load3D() {
    if (!USE_3D) return Promise.reject();
    if (!threeLoading) threeLoading = Promise.all([loadScript(ROOT + "assets/3d/logo-model.js"), loadScript(ROOT + "assets/js/scene3d.js")]).then(function () {
      three = W.EDDINO_3D;
      var canvas = D.getElementById("scene");
      if (canvas && three && W.EDDINO_LOGO_GLB) {
        logo3d = three.createLogo(canvas, { glb: W.EDDINO_LOGO_GLB, page: page(), theme: theme(), onReady: function () { canvas.classList.add("is-ready"); } });
        if (logo3d) { var away0 = (W.scrollY || 0) > W.innerHeight * 0.6; logo3d.setPaused(away0); sceneEl && sceneEl.classList.toggle("is-away", away0); }
      }
      return three;
    });
    return threeLoading;
  }
  function mount3DObjects(root) {
    if (!USE_3D) return;
    var pencils = root.querySelectorAll("[data-pencil]"), plays = root.querySelectorAll("[data-play3d]");
    if (!pencils.length && !plays.length) return;
    load3D().then(function () {
      if (!three) return;
      Array.prototype.forEach.call(plays, function (el) { if (el.isConnected && !el.__3d) { el.__3d = three.mountPlay(el, { theme: theme() }); if (el.__3d) objects.push(el.__3d); } });
      if (!pencils.length) return;
      return loadScript(ROOT + "assets/3d/pencil-model.js").then(function () {
        Array.prototype.forEach.call(pencils, function (el) { if (el.isConnected && !el.__3d) { el.__3d = three.mountPencil(el, { glb: W.EDDINO_PENCIL_GLB }); if (el.__3d) objects.push(el.__3d); } });
      });
    }).catch(function () {});
  }
  function unmount3DObjects() { objects.forEach(function (o) { try { o.dispose(); } catch (e) {} }); objects = []; }

  /* ---------- home: the brand film plays when it is on screen ---------- */
  function initReel(root) {
    each("[data-reel]", function (fig) {
      var v = fig.querySelector("video"), btn = fig.querySelector(".film-sound"), label = fig.querySelector(".film-sound-label");
      if (!v || !btn) return;
      var auto = !LITE && !REDUCE, userPaused = false;
      function load() {
        if (v.getAttribute("src")) return;
        var small = v.getAttribute("data-src-small");
        v.src = small && W.innerWidth <= 700 ? small : v.getAttribute("data-src");
      }
      function play() { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      function setLabel() { if (label) label.textContent = t(v.muted ? "common.soundOn" : "common.soundOff"); btn.setAttribute("aria-pressed", String(!v.muted)); }
      btn.addEventListener("click", function () {
        if (v.muted) { v.muted = false; v.currentTime = 0; play(); track("film_sound_on", {}); } else v.muted = true;
        setLabel();
      });
      if ("IntersectionObserver" in W) {
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { if (auto || !v.muted) play(); } else if (!v.paused) v.pause(); });
        }, { threshold: 0.25 });
        io.observe(fig); pageCleanups.push(function () { io.disconnect(); v.pause(); });
      }
      setLabel();
      pageRenderers.push(setLabel);
    }, root);
  }

  /* ---------- services: open and close the service boxes ---------- */
  function initAccordion(root) {
    var boxes = root.querySelectorAll(".svc");
    if (!boxes.length) return;
    function set(box, open) { box.classList.toggle("open", open); var h = box.querySelector(".svc-head"); if (h) h.setAttribute("aria-expanded", String(open)); }
    Array.prototype.forEach.call(boxes, function (box) {
      set(box, box.hasAttribute("data-open"));
      box.querySelector(".svc-head").addEventListener("click", function () {
        var open = !box.classList.contains("open");
        Array.prototype.forEach.call(boxes, function (b) { if (b !== box) set(b, false); });
        set(box, open);
      });
    });
    var m = location.hash.match(/^#service-(\d)$/);
    if (m) { var target = root.querySelector("#service-" + m[1]); if (target) { Array.prototype.forEach.call(boxes, function (b) { set(b, b === target); }); } }
  }

  /* ---------- chips (pills you can pick) ---------- */
  function chip(type, name, value, text, checked) {
    return '<label class="chip"><input type="' + type + '" name="' + name + '" value="' + value + '"' + (checked ? " checked" : "") + "><span>" + esc(text) + "</span></label>";
  }

  /* ---------- brief lab ---------- */
  function initLab(root) {
    each("[data-lab]", function (form, n) {
      var box = form.closest(".lab"), out = box && box.querySelector("[data-lab-output]");
      if (!out) return;
      var st = { s: 0, g: 0 }, sName = "sector-" + n, gName = "goal-" + n;
      function plan(animate) {
        var L = t("lab"), s = L.sectors[st.s], g = L.goals[st.g];
        if (!s || !g) return;
        var rows = [["idea", s.ideas[st.g]], ["video", g.video], ["visuals", s.visuals], ["mix", g.mix], ["where", g.where], ["measure", g.measure]];
        out.classList.remove("is-animated");
        if (animate && !REDUCE) { void out.offsetWidth; out.classList.add("is-animated"); }
        out.innerHTML = '<div class="sheet-head"><p class="sheet-for">' + esc(L.planFor) + '</p><p class="sheet-title">' + esc(s.name) + "<br><span>" + esc(g.name) + "</span></p></div>" +
          '<dl class="sheet-rows">' + rows.map(function (r, i) { return '<div class="sheet-row" style="--i:' + i + '"><dt>' + esc(L.rows[r[0]]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl>" +
          '<div class="sheet-foot"><p>' + esc(L.note) + '</p><a class="btn" href="' + ROOT + pageUrl("contact") + '" data-magnetic>' + esc(L.cta) + " " + ARROW + "</a></div>";
        bindMagnetic(out); bindRipple(out);
      }
      function render() {
        var L = t("lab");
        form.querySelector("[data-lab-sectors]").innerHTML = (L.sectors || []).map(function (s, i) { return chip("radio", sName, i, s.name, i === st.s); }).join("");
        form.querySelector("[data-lab-goals]").innerHTML = (L.goals || []).map(function (g, i) { return chip("radio", gName, i, g.name, i === st.g); }).join("");
        plan(false);
      }
      form.addEventListener("change", function (e) {
        if (e.target.name === sName) st.s = +e.target.value;
        if (e.target.name === gName) st.g = +e.target.value;
        plan(true);
        track("brief_lab_plan", { sector: C.en.lab.sectors[st.s].name, goal: C.en.lab.goals[st.g].name });
      });
      form.addEventListener("submit", function (e) { e.preventDefault(); });
      render();
      pageRenderers.push(render);
    }, root);
  }

  /* ---------- contact form (sends to Formspree) ---------- */
  function initContact(root) {
    each("[data-contact-form]", function (form) {
      var needs = form.querySelector("[data-needs]"), note = form.querySelector(".form-note");
      var button = form.querySelector("button[type='submit']"), label = form.querySelector(".btn-label"), timer = null;
      function renderNeeds() {
        if (!needs) return;
        var checked = Array.prototype.map.call(needs.querySelectorAll("input:checked"), function (i) { return +i.value; });
        needs.innerHTML = (t("contact.needsList") || []).map(function (l, i) { return chip("checkbox", "needs", i, l, checked.indexOf(i) > -1); }).join("");
      }
      function setNote(text, err) { if (note) { note.textContent = text || ""; note.classList.toggle("is-error", !!err); } }
      function setButton(key, busy) { if (label) label.textContent = t(key); if (button) button.disabled = !!busy; }
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (form.getAttribute("data-sending")) return;
        var f = form.elements, req = [f.name, f.email, f.message];
        var bad = req.filter(function (el) { return !el.value.trim() || (el.type === "email" && !el.checkValidity()); });
        req.forEach(function (el) { el.setAttribute("aria-invalid", String(bad.indexOf(el) > -1)); });
        if (bad.length) {
          setNote(t("contact.invalid"), true); bad[0].focus();
          form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
          return;
        }
        if (f._gotcha && f._gotcha.value) return;
        var picked = Array.prototype.map.call(needs ? needs.querySelectorAll("input:checked") : [], function (i) { return C.en.contact.needsList[+i.value]; });
        var email = f.email.value.trim(), data = new FormData();
        data.append("name", f.name.value.trim()); data.append("email", email); data.append("website", f.company ? f.company.value.trim() : "");
        data.append("goal", picked.join(", ") || "-"); data.append("message", f.message.value.trim());
        data.append("language", lang() === "fr" ? "French" : "English");
        data.append("_replyto", email);
        data.append("_subject", "New audit request from " + f.name.value.trim() + (picked.length ? " (" + picked.join(", ") + ")" : ""));
        form.setAttribute("data-sending", "1"); clearTimeout(timer);
        setButton("contact.sending", true); setNote("", false);
        fetch(CFG.formspree || "https://formspree.io/f/xkjjvdwp", { method: "POST", headers: { Accept: "application/json" }, body: data })
          .then(function (r) { if (!r.ok) throw new Error("Formspree answered " + r.status); })
          .then(function () {
            form.reset(); req.forEach(function (el) { el.removeAttribute("aria-invalid"); }); renderNeeds();
            setButton("contact.sent", false); setNote(t("contact.success").replace("{email}", email), false);
            form.classList.remove("sent-pop"); void form.offsetWidth; form.classList.add("sent-pop");
            track("generate_lead", { form_name: "contact", services: picked.join(", ") });
            timer = setTimeout(function () { setButton("contact.send", false); }, 6000);
          })
          .catch(function (err) { if (W.console) console.error("Contact form not sent:", err); setButton("contact.send", false); setNote(t("contact.error"), true); })
          .then(function () { form.removeAttribute("data-sending"); });
      });
      renderNeeds();
      pageRenderers.push(renderNeeds);
    }, root);
  }

  /* ---------- blog list and work projects (drawn from content) ---------- */
  function initBlogList(root) {
    each("[data-blog-list]", function (list) {
      function render(again) {
        var posts = W.EDDINO_BLOG_POSTS || [], l = lang(), pick = function (o) { return (o && (o[l] || o.en)) || ""; };
        if (!posts.length) { list.innerHTML = '<div class="glass blog-empty"><p>' + esc(t("blog.empty")) + "</p></div>"; return; }
        list.innerHTML = posts.map(function (p, i) {
          var cat = pick(p.category);
          return '<a class="card glass post-card" href="' + ROOT + esc(p.file) + (FILE ? ".html" : "") + '" data-tilt="4" data-reveal data-delay="' + (i * 0.08).toFixed(2) + '">' +
            (cat ? '<span class="work-tag">' + esc(cat) + "</span>" : "") + "<h3>" + esc(pick(p.title)) + "</h3><p>" + esc(pick(p.description)) + "</p>" +
            '<span class="post-meta">' + esc(formatDate(p.date)) + " · " + p.minutes + " " + esc(t("blog.minutes")) + '</span><span class="link-arrow">' + esc(t("blog.readMore")) + " " + ARROW + "</span></a>";
        }).join("");
        bindTilt(list); bindReveal(list, again);
      }
      render(false);
      pageRenderers.push(render);
    }, root);
  }
  function initProjects(root) {
    each("[data-projects]", function (box) {
      var section = box.closest("[data-projects-section]");
      function render(again) {
        var list = t("work.projects") || [];
        if (section) section.hidden = !list.length;
        box.innerHTML = list.map(function (p, i) {
          var tag = p.link ? "a" : "div", href = p.link ? ' href="' + esc(p.link) + '"' : "";
          return "<" + tag + href + ' class="work-card glass project" data-tilt="4" data-reveal data-delay="' + (i * 0.06).toFixed(2) + '"><div class="work-media"><img src="' + ROOT + esc(p.image) + '" alt="' + esc(p.alt || "") + '" width="800" height="800" loading="lazy" decoding="async"></div>' +
            '<div class="work-info glass-inner"><span class="work-tag">' + esc(p.type) + "</span><h3>" + esc(p.title) + "</h3></div></" + tag + ">";
        }).join("");
        bindTilt(box); bindReveal(box, again);
      }
      render(false);
      pageRenderers.push(render);
    }, root);
  }

  /* ---------- mounting a page (first load and after each page change) ---------- */
  var main = D.getElementById("main");
  var pageCleanups = [];
  function mountPage(root, first) {
    pageRenderers = [];
    if (!first) applyText(root);
    applyConfig(root);
    applyMeta();
    initAccordion(root); initReel(root); initLab(root); initContact(root); initBlogList(root); initProjects(root);
    bindReveal(root); bindParallax(root); bindTilt(root); bindMagnetic(root); bindRipple(root); bindHoverZoom(root);
    mount3DObjects(root);
    movePill(first);
    if (logo3d) logo3d.setPreset(page());
    playTitles(root);
    updateScroll();
  }
  function unmountPage() {
    pageCleanups.forEach(function (fn) { try { fn(); } catch (e) {} }); pageCleanups = [];
    unbindParallax(); unmount3DObjects(); tilting.clear();
    if (revealIO) { revealIO.disconnect(); revealIO = null; }
    if (cursor) cursor.classList.remove("as-name", "hover");
  }

  /* ---------- smooth page changes (online only; opened from the folder, pages load normally) ---------- */
  function scrollToHash(hash, smooth) {
    var el = hash && hash.length > 1 ? D.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (el) el.scrollIntoView({ behavior: smooth && !REDUCE ? "smooth" : "auto", block: "start" });
    return !!el;
  }
  var navBusy = false, queued = null;
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function navigate(url, push) {
    if (navBusy) { queued = [url, push]; return; }
    navBusy = true;
    var target = new URL(url, location.href);
    if (!REDUCE) main.classList.add("is-leaving");
    var fetched = fetch(target.href, { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); });
    Promise.all([fetched, wait(REDUCE ? 0 : 400)]).then(function (res) {
      var doc = new DOMParser().parseFromString(res[0], "text/html");
      var next = doc.getElementById("main");
      if (!next) throw new Error("no main");
      if (push) history.pushState({}, "", target.href);
      unmountPage();
      D.body.setAttribute("data-page", doc.body.getAttribute("data-page") || "home");
      // keep the blog post meta (titles) for the language switch
      each('meta[name^="post-title"]', function (m) { m.remove(); });
      each('meta[name^="post-title"]', function (m) { D.head.appendChild(m.cloneNode()); }, doc.head);
      main.className = next.className;
      main.innerHTML = next.innerHTML;
      main.classList.remove("is-leaving");
      W.scrollTo(0, 0);
      mountPage(main, false);
      if (!REDUCE) { main.classList.add("is-entering"); setTimeout(function () { main.classList.remove("is-entering"); }, 960); }
      if (target.hash) setTimeout(function () { scrollToHash(target.hash, true); }, 350);
      try { main.focus({ preventScroll: true }); } catch (e) {}
      track("page_view", { page_location: location.href, page_title: D.title });
    }).catch(function () { location.href = target.href; }).then(function () {
      navBusy = false;
      if (queued) { var q = queued; queued = null; navigate(q[0], q[1]); }
    });
  }
  D.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var u;
    try { u = new URL(a.getAttribute("href"), location.href); } catch (err) { return; }
    var samePage = u.origin === location.origin && u.pathname === location.pathname && u.search === location.search;
    if (samePage && u.hash) { if (scrollToHash(u.hash, true)) { e.preventDefault(); history.replaceState({}, "", u.hash); } return; }
    if (!CAN_ROUTE || u.origin !== location.origin || !/(\.html|\/|\/[^\/.]+)$/.test(u.pathname)) return;
    e.preventDefault();
    if (samePage) { W.scrollTo({ top: 0, behavior: REDUCE ? "auto" : "smooth" }); return; }
    navigate(u.href, true);
  });
  if (CAN_ROUTE) W.addEventListener("popstate", function () { navigate(location.href, false); });

  /* ---------- analytics: clicks that matter ---------- */
  D.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "", where = a.closest(".footer") ? "footer" : a.closest(".nav") ? "header" : page();
    if (href.indexOf("mailto:") === 0) track("contact_email_click", { location: where });
    else if (href.indexOf("https://wa.me/") === 0) track("whatsapp_click", { location: where });
    else if (a.hasAttribute("data-social")) track("social_click", { network: a.getAttribute("data-social") });
    else if (/contact(\.html)?(#.*)?$/.test(href)) track("cta_click", { location: where, label: plain(a.textContent) });
  });

  /* ---------- start ---------- */
  // Links in the top bar and footer were written for the first page: make them full
  // addresses so they keep working after a smooth page change
  each(".nav a[href], .footer a[href]", function (a) { var h = a.getAttribute("href"); if (h && !/^(mailto:|https?:|#)/.test(h)) a.setAttribute("href", a.href); });
  each(".nav img, .footer img", function (img) { img.setAttribute("src", img.src); });
  each('link[rel~="icon"], link[rel="apple-touch-icon"]', function (l) { l.setAttribute("href", l.href); }); // tab icons too
  applyConfig(D);
  applyText(D);
  H.classList.remove("i18n-wait");
  mountPage(main, true);
  if (location.hash && location.hash.length > 1 && !/^#\//.test(location.hash)) setTimeout(function () { scrollToHash(location.hash, false); }, 60);

  if (USE_3D) {
    var go = function () { (W.requestIdleCallback || function (f) { setTimeout(f, 200); })(function () { load3D().catch(function () {}); }, { timeout: 1500 }); };
    if (D.readyState === "complete") go(); else W.addEventListener("load", go);
  }
  DESKTOP.addEventListener && DESKTOP.addEventListener("change", function (e) { if (e.matches && !USE_3D && !LITE && webgl()) { USE_3D = true; load3D().then(function () { mount3DObjects(main); }).catch(function () {}); } });
})();
