/* ==========================================================================
   ICoRD'27 hero carousel: a small React island
   React 18 + Embla Carousel (embla-carousel-react) + Autoplay, written with
   htm (JSX-like tagged templates), so the site needs no build step.

   Automatic only: no buttons, dots or dragging. Moves every DELAY ms,
   pauses while the pointer is over it, when it is off screen or the tab is
   hidden.

   ON / OFF: set data-carousel="off" on <section class="hero"> in index.html
   to hide the carousel (the ICoRD mural then fills that space). With "off"
   this file does nothing.

   Mounts into #hero-carousel-root and replaces the static first photo that is
   there for visitors without JavaScript.
   ========================================================================== */
(function () {
  "use strict";

  var mountEl = document.getElementById("hero-carousel-root");
  var hero = mountEl && mountEl.closest(".hero");
  if (!mountEl || (hero && hero.getAttribute("data-carousel") === "off")) return;
  if (!window.React || !window.ReactDOM || !window.EmblaCarouselReact || !window.htm) return;

  var React = window.React;
  var useState = React.useState;
  var useEffect = React.useEffect;
  var useCallback = React.useCallback;
  var useRef = React.useRef;
  var html = window.htm.bind(React.createElement);
  var useEmblaCarousel = window.EmblaCarouselReact;
  var Autoplay = window.EmblaCarouselAutoplay;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !/[?&]motion=on\b/.test(window.location.search);

  var DELAY = 5000;
  var SHAPES = ["circle", "triangle", "rect"];
  var SLIDES = [
    { src: "assets/images/hero/hero-talk.jpg", alt: "A speaker presenting design research at a past ICoRD conference", caption: "Keynotes from leading design researchers" },
    { src: "assets/images/hero/hero-community.jpg", alt: "Group photo of ICoRD participants on campus", caption: "The ICoRD community, together" },
    { src: "assets/images/hero/hero-auditorium.jpg", alt: "Delegates seated in the auditorium during a plenary session", caption: "Plenary sessions in the auditorium" },
    { src: "assets/images/hero/hero-keynote.jpg", alt: "A presenter speaking at a podium decorated with flowers", caption: "Ideas shared from the podium" },
    { src: "assets/images/hero/hero-evening.jpg", alt: "Evening networking event on the campus lawns", caption: "Evenings of networking on campus" }
  ];

  function HeroCarousel() {
    var autoplay = useRef(Autoplay ? Autoplay({ delay: DELAY, stopOnInteraction: false, stopOnMouseEnter: true }) : null);
    var plugins = autoplay.current ? [autoplay.current] : [];
    var emblaPair = useEmblaCarousel({ loop: true, duration: 34, align: "start", watchDrag: false }, plugins);
    var emblaRef = emblaPair[0];
    var api = emblaPair[1];

    var selectedState = useState(0);
    var selected = selectedState[0], setSelected = selectedState[1];
    var imgRefs = useRef([]);

    var onSelect = useCallback(function (emblaApi) { setSelected(emblaApi.selectedScrollSnap()); }, []);

    // Parallax: images drift against the scroll direction while slides move
    var onScroll = useCallback(function (emblaApi) {
      if (reduceMotion) return;
      var progress = emblaApi.scrollProgress();
      var snaps = emblaApi.scrollSnapList();
      var engine = emblaApi.internalEngine();
      snaps.forEach(function (snap, i) {
        var diff = snap - progress;
        if (engine.options.loop) {
          engine.slideLooper.loopPoints.forEach(function (lp) {
            var target = lp.target();
            if (i === lp.index && target !== 0) {
              var sign = Math.sign(target);
              if (sign === -1) diff = snap - (1 + progress);
              if (sign === 1) diff = snap + (1 - progress);
            }
          });
        }
        var img = imgRefs.current[i];
        if (img) img.style.transform = "translateX(" + (diff * -38) + "%) scale(1.18)";
      });
    }, []);

    useEffect(function () {
      if (!api) return;
      onSelect(api);
      onScroll(api);
      api.on("select", onSelect).on("reInit", onSelect).on("scroll", onScroll).on("reInit", onScroll);
      return function () { api.off("select", onSelect).off("scroll", onScroll); };
    }, [api, onSelect, onScroll]);

    // Pause while the hero is off screen or the tab is hidden
    useEffect(function () {
      if (!api || !api.plugins().autoplay) return;
      var ap = api.plugins().autoplay;
      var visible = true;
      function sync() { if (visible && !document.hidden) ap.play(); else ap.stop(); }
      var io = "IntersectionObserver" in window ? new IntersectionObserver(function (e) { visible = e[0].isIntersecting; sync(); }, { threshold: 0.2 }) : null;
      if (io) io.observe(mountEl);
      document.addEventListener("visibilitychange", sync);
      return function () { if (io) io.disconnect(); document.removeEventListener("visibilitychange", sync); };
    }, [api]);

    return html`
      <div class="hc" aria-roledescription="carousel" aria-label="Moments from past ICoRD conferences">
        <div class="hc-viewport" ref=${emblaRef}>
          <div class="hc-container">
            ${SLIDES.map(function (s, i) {
              return html`
                <figure key=${s.src} class=${"hc-slide" + (i === selected ? " is-selected" : "")} role="group" aria-roledescription="slide" aria-label=${(i + 1) + " of " + SLIDES.length} aria-hidden=${i === selected ? "false" : "true"}>
                  <div class="hc-media">
                    <img ref=${function (el) { imgRefs.current[i] = el; }} src=${s.src} alt=${s.alt} loading=${i === 0 ? "eager" : "lazy"} draggable="false" />
                  </div>
                  <figcaption class="hc-caption"><span class=${"hc-shape shape shape-" + SHAPES[i % 3]} aria-hidden="true"></span>${s.caption}</figcaption>
                </figure>`;
            })}
          </div>
        </div>
      </div>`;
  }

  ReactDOM.createRoot(mountEl).render(html`<${HeroCarousel} />`);
  mountEl.classList.add("is-react");
})();
