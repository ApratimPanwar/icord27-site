/* ICoRD'27 speakers section: expanding keynote gallery + GSAP motion.
   Uses the GSAP, ScrollTrigger and SplitText files the page already loads. */
(function () {
  "use strict";
  var root = document.getElementById("speakers");
  if (!root) return;
  var cards = [].slice.call(root.querySelectorAll(".spk-card"));
  var wide = window.matchMedia("(min-width: 1101px)");
  var canHover = window.matchMedia("(hover: hover)").matches;
  root.classList.add("spk-js");

  function open(card) {
    cards.forEach(function (c) {
      var on = c === card;
      c.classList.toggle("is-open", on);
      var b = c.querySelector(".spk-face");
      // On the swipe rail every card is already open, so the button does nothing there
      if (wide.matches) { b.setAttribute("aria-expanded", on ? "true" : "false"); b.removeAttribute("tabindex"); }
      else { b.removeAttribute("aria-expanded"); b.setAttribute("tabindex", "-1"); }
    });
  }
  cards.forEach(function (card) {
    var b = card.querySelector(".spk-face"), t;
    b.addEventListener("focus", function () { if (b.matches(":focus-visible")) open(card); });
    if (canHover) {
      // short delay: crossing the gallery does not open every panel on the way
      card.addEventListener("mouseenter", function () { t = setTimeout(function () { open(card); }, 110); });
      card.addEventListener("mouseleave", function () { clearTimeout(t); });
    }
  });
  function current() { return root.querySelector(".spk-card.is-open") || cards[0]; }
  open(current());
  wide.addEventListener("change", function () { open(current()); });

  // Clicking anywhere on an open card shows the talk and speaker details.
  // Native dialogs: Escape closes, focus returns to the "About the talk" button.
  [].forEach.call(root.querySelectorAll(".spk-award, .spk-card"), function (card) {
    var more = card.querySelector(".spk-more");
    card.addEventListener("click", function () {
      // Wide gallery: a click on a closed panel (touch, or a very quick click) opens the panel first
      if (wide.matches && card.classList.contains("spk-card") && !card.classList.contains("is-open")) { open(card); return; }
      if (String(window.getSelection())) return; // the visitor is selecting text
      var d = document.getElementById(more.getAttribute("data-bio"));
      more.focus({ preventScroll: true }); // Safari does not focus a clicked button
      d.showModal();
      d.scrollTop = 0;
    });
  });
  [].forEach.call(root.querySelectorAll(".spk-dialog"), function (d) {
    d.querySelector(".spk-close").addEventListener("click", function () { d.close(); });
    d.addEventListener("click", function (e) {
      if (e.target !== d) return; // a click on the dimmed page closes it
      var r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  });

  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches && !/[?&]motion=on\b/.test(location.search);
  if (calm || !window.gsap || !window.ScrollTrigger) return;
  void root.offsetWidth; // settle the gallery layout first, so it does not animate on load
  root.classList.add("spk-motion");
  gsap.registerPlugin(ScrollTrigger);

  if (window.SplitText) gsap.registerPlugin(SplitText);
  // Each part (awards, keynotes) has its own heading, revealed as it scrolls in
  [].forEach.call(root.querySelectorAll(".spk-head"), function (head) {
    var h2 = head.querySelector("h2");
    var words = window.SplitText ? SplitText.create(h2, { type: "words", aria: "auto" }).words : h2;
    gsap.timeline({ scrollTrigger: { trigger: head, start: "top 84%", once: true }, defaults: { ease: "power3.out" } })
      .from(words, { y: 34, opacity: 0, rotation: 4, transformOrigin: "0% 100%", duration: .8, stagger: .07 })
      .from(head.querySelector("p"), { y: 16, opacity: 0, duration: .6 }, .3);
  });

  [].forEach.call(root.querySelectorAll(".spk-award"), function (card, i) {
    var q = gsap.utils.selector(card);
    gsap.timeline({ scrollTrigger: { trigger: card, start: "top 84%", once: true }, delay: i * .12, defaults: { ease: "power3.out" } })
      .from(card, { y: 50, opacity: 0, duration: .8 })
      .from(q(".spk-disc"), { scale: 0, duration: .9, ease: "back.out(1.5)" }, .2)
      .from(q(".spk-pop img"), { yPercent: 100, duration: .95 }, .38)
      .from(q(".spk-award-copy > *"), { y: 16, opacity: 0, duration: .55, stagger: .07 }, .3);
  });
  gsap.from(cards, { y: 70, opacity: 0, duration: .8, stagger: .08, ease: "power3.out", clearProps: "transform,opacity",
    scrollTrigger: { trigger: ".spk-rail", start: "top 88%", once: true } });
})();
