/* ==========================================================================
   ICoRD'27 motion layer
   Vanilla + GSAP ports of a few React Bits ideas (SplitText, RotatingText,
   CircularText, CountUp, Magnet, ClickSpark, ScrollVelocity, ScrollReveal,
   AnimatedContent), tuned to the ICoRD'27 shapes:
   circle = Design of AI, triangle = Design by AI, rectangle = Design with AI.

   Murals use icord-pattern.js (canvas[data-mural] and #hero-mural).
   Everything here is decorative. Content is fully visible without this file,
   and nothing here touches the registration calculator or payment code.
   The hero photo carousel is a separate React island (hero-carousel.js).
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined";
  // Preview switch: ?motion=on shows the full motion even when the OS asks for reduced motion
  var forceMotion = /[?&]motion=on\b/.test(window.location.search);
  if (forceMotion) {
    reduceMotion = false;
    if (hasGsap) gsap.ticker.lagSmoothing(0);
  }
  var BRAND = ["#b72c69", "#57d333", "#138e9e", "#b1ee0b"];
  var SHAPES = ["circle", "triangle", "rect"];

  if (!hasGsap) document.documentElement.classList.add("no-gsap");
  if (hasGsap) {
    if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ------------------------------------------------------------------
     2. Hero intro: SplitText headline + shapes build-in
     ------------------------------------------------------------------ */
  function initHeroIntro() {
    if (!hasGsap || reduceMotion) return;
    var tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    var lines = $$(".hero h1 .line");

    if (window.SplitText && lines.length) {
      lines.forEach(function (line, i) {
        // words only, no overflow masks: descenders (g, y, commas) are never clipped
        var split = SplitText.create(line, { type: "words", aria: "auto" });
        tl.from(split.words, { y: 34, opacity: 0, rotation: 4, transformOrigin: "0% 100%", duration: .8, stagger: .08 }, .1 + i * .15);
      });
    } else {
      tl.from(lines, { y: 34, opacity: 0, duration: .8, stagger: .15 }, .1);
    }
    tl.from(".hero .eyebrow", { y: 14, opacity: 0, duration: .6 }, 0)
      .from(".hero-meta, .hero-actions > *", { y: 18, opacity: 0, duration: .7, stagger: .08 }, .55)
      .from(".hero-carousel-root", { y: 30, opacity: 0, duration: 1 }, .25)
      .from(".hero-mural", { opacity: 0, duration: 1.4, ease: "power1.out" }, .2);

    // Safety net: if animation frames are throttled (background tab, slow device),
    // never leave the hero half-built.
    window.setTimeout(function () { if (tl.progress() < 1) tl.progress(1); }, 3500);
  }

  /* Hovering a headline line nudges its matching shape */
  function initLineShapeLink() {
    if (!hasGsap || reduceMotion) return;
    var pairs = [[".hero h1 .of", ".eyebrow .shape-circle"],
                 [".hero h1 .by", ".eyebrow .shape-triangle"],
                 [".hero h1 .with", ".eyebrow .shape-rect"]];
    pairs.forEach(function (p) {
      var line = $(p[0]);
      if (!line) return;
      line.addEventListener("mouseenter", function () {
        gsap.fromTo(p[1], { y: 0 }, { y: -10, duration: .22, yoyo: true, repeat: 1, ease: "power2.out" });
      });
    });
  }

  function initRotatingText() {
    var el = $("#rotating-text");
    if (!el) return;
    var words = (el.getAttribute("data-words") || "").split("|");
    if (words.length < 2 || reduceMotion) return;
    var i = 0;
    window.setInterval(function () {
      i = (i + 1) % words.length;
      if (!hasGsap) { el.textContent = words[i]; return; }
      gsap.to(el, { yPercent: -100, opacity: 0, duration: .35, ease: "power2.in", onComplete: function () {
        el.textContent = words[i];
        gsap.fromTo(el, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .45, ease: "power3.out" });
      } });
    }, 2800);
  }

  /* ------------------------------------------------------------------
     6. CountUp for the early-bird days left
     ------------------------------------------------------------------ */
  function initCountUp() {
    $$("[data-countup]").forEach(function (el) {
      var target = parseInt(el.getAttribute("data-countup"), 10);
      if (!hasGsap || reduceMotion || !(target > 0)) { el.textContent = target; return; }
      var o = { v: 0 };
      gsap.to(o, { v: target, duration: 1.6, delay: 1.1, ease: "power2.out", onUpdate: function () { el.textContent = Math.round(o.v); } });
    });
  }

  /* ------------------------------------------------------------------
     7. Magnet buttons
     ------------------------------------------------------------------ */
  function initMagnet() {
    if (!hasGsap || reduceMotion || window.matchMedia("(hover: none)").matches) return;
    $$("[data-magnet]").forEach(function (btn) {
      var xTo = gsap.quickTo(btn, "x", { duration: .5, ease: "elastic.out(1, .45)" });
      var yTo = gsap.quickTo(btn, "y", { duration: .5, ease: "elastic.out(1, .45)" });
      btn.addEventListener("mousemove", function (e) {
        var r = btn.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * .28);
        yTo((e.clientY - (r.top + r.height / 2)) * .38);
      });
      btn.addEventListener("mouseleave", function () { xTo(0); yTo(0); });
    });
  }

  /* ------------------------------------------------------------------
     9. ScrollVelocity marquee of the conference tracks
     ------------------------------------------------------------------ */
  function initMarquee() {
    var rows = $$(".marquee-row");
    if (!rows.length) return;
    rows.forEach(function (row) {
      var track = $(".marquee-track", row);
      // duplicate the items once for a seamless loop; the copy is hidden from screen readers
      $$(".marquee-item", track).forEach(function (item) {
        var copy = item.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        track.appendChild(copy);
      });
    });
    if (!hasGsap || reduceMotion) return;
    var loops = rows.map(function (row) {
      var track = $(".marquee-track", row);
      var dir = row.getAttribute("data-dir") === "right" ? 1 : -1;
      var tween = gsap.fromTo(track, { xPercent: dir === -1 ? 0 : -50 }, { xPercent: dir === -1 ? -50 : 0, duration: 110, ease: "none", repeat: -1 });
      row.addEventListener("mouseenter", function () { gsap.to(tween, { timeScale: .25, duration: .5 }); });
      row.addEventListener("mouseleave", function () { gsap.to(tween, { timeScale: 1, duration: .5 }); });
      return tween;
    });
    // (no scroll-velocity speed-up: reviewers found it too fast)
  }

  /* ------------------------------------------------------------------
     10. Scroll animations: timeline draw, quick links, background shapes
     ------------------------------------------------------------------ */
  function initScrollScenes() {
    if (!hasGsap || reduceMotion || !window.ScrollTrigger) return;

    var tlEl = $(".timeline-brand");
    if (tlEl) {
      gsap.timeline({ scrollTrigger: { trigger: tlEl, start: "top 88%", once: true } })
        .from(".timeline-brand ol", { "--line-scale": 0, duration: 1.2, ease: "power2.inOut" })
        .from(".timeline-brand .dot", { scale: 0, duration: .45, stagger: .09, ease: "back.out(2.5)" }, .15)
        .from(".timeline-brand .date, .timeline-brand .label, .timeline-brand .now-tag", { y: 12, opacity: 0, duration: .5, stagger: .03 }, .25);
    }

    ScrollTrigger.batch(".quick-links li", {
      start: "top 92%", once: true,
      onEnter: function (els) { gsap.from(els, { y: 30, opacity: 0, duration: .7, stagger: .1, ease: "power3.out" }); }
    });


    var figs = $$(".footer-figures .fig");
    if (figs.length) {
      gsap.from(figs, { y: 40, opacity: 0, duration: .8, stagger: .15, ease: "back.out(1.6)",
        scrollTrigger: { trigger: ".site-footer", start: "top 90%", once: true } });
    }
  }

  /* ------------------------------------------------------------------
     11. ScrollReveal for sections loaded into #icord-sections
     ------------------------------------------------------------------ */
  function revealSections(root) {
    if (!hasGsap || reduceMotion || !window.ScrollTrigger || !root) return;
    var heading = $("h2", root);
    if (heading && window.SplitText && !heading.dataset.split) {
      heading.dataset.split = "1";
      var split = SplitText.create(heading, { type: "words", aria: "auto" });
      gsap.from(split.words, { opacity: 0, y: 18, filter: "blur(8px)", duration: .7, stagger: .06, ease: "power3.out" });
    }
    var blocks = $$(".theme-card, .cardbox, .reg-card, .reg-steps li, .reg-more details, .cta-band, .row.featurette > .col-md-12 > p, .row.featurette > .col-md-12 > ul, .row.featurette > .col-md-12 > table, .row.featurette > .col-md-12 > h4, .row.featurette > .col-md-12 > h5", root);
    if (!blocks.length) return;
    gsap.set(blocks, { opacity: 0, y: 26 });
    ScrollTrigger.batch(blocks, {
      start: "top 94%", once: true,
      onEnter: function (els) { gsap.to(els, { opacity: 1, y: 0, duration: .65, stagger: .06, ease: "power3.out", clearProps: "transform,opacity" }); }
    });
    ScrollTrigger.refresh();
  }

  function watchSections() {
    var host = $("#icord-sections");
    if (!host) return;
    revealSections(host);
    if (!("MutationObserver" in window)) return;
    var pending = null;
    new MutationObserver(function () {
      window.clearTimeout(pending);
      pending = window.setTimeout(function () { revealSections(host); mountMurals(host); }, 30);
    }).observe(host, { childList: true });
  }

  /* ------------------------------------------------------------------
     ICoRD mural (icord-pattern.js): hero backdrop + accents
     ------------------------------------------------------------------ */
  var murals = [];
  function initHeroMural() {
    var canvas = $("#hero-mural");
    if (!canvas || !window.ICoRDPattern) return;
    var small = window.matchMedia("(max-width: 640px)").matches;
    murals.push({ canvas: canvas, p: ICoRDPattern.create(canvas, {
      cell: small ? 24 : 30, density: .62, detail: .3, seed: 27, ground: "none", light: true,
      lens: small ? 90 : 130, speed: .8, eventTarget: $(".hero")
    }) });
  }
  function mountMurals(root) {
    if (!window.ICoRDPattern) return;
    // stop murals whose canvas was replaced (sections are swapped in and out)
    murals = murals.filter(function (m) {
      if (document.body.contains(m.canvas)) return true;
      m.p.destroy();
      return false;
    });
    $$("canvas[data-mural]", root || document).forEach(function (canvas) {
      if (canvas.dataset.mounted) return;
      canvas.dataset.mounted = "1";
      var opts = { ground: "ink", detail: .3 };
      try { var extra = JSON.parse(canvas.getAttribute("data-mural") || "{}"); for (var k in extra) opts[k] = extra[k]; } catch (e) { /* keep defaults */ }
      opts.eventTarget = canvas.parentElement;
      murals.push({ canvas: canvas, p: ICoRDPattern.create(canvas, opts) });
    });
  }

  /* ------------------------------------------------------------------ */
  function boot() {
    initHeroMural();
    mountMurals();
    initHeroIntro();
    initLineShapeLink();
    initRotatingText();
    initCountUp();
    initMagnet();
    initMarquee();
    initScrollScenes();
    watchSections();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
