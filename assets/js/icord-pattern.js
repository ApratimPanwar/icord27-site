/* ==========================================================================
   ICoRD'27 mural pattern
   A tiled "mural" built only from the ICoRD'27 shapes and colours:
     circle   -> Design of AI   (magenta family)
     triangle -> Design by AI   (green family)
     square   -> Design with AI (teal family)
   Flowing colour bands come from seeded noise, so every seed gives a
   different but repeatable composition.

   Usage
     var p = ICoRDPattern.create(canvasEl, { cell: 32, density: .5, seed: 7 });
     p.set({ ground: "paper" });  p.reseed();  p.destroy();
     var svg = ICoRDPattern.toSVG({ cols: 24, rows: 12, cell: 32, seed: 7 });

   Detail (0..1): 0 = plain circles / triangles / squares; higher values mix
   in detailed variants (rings, dots, half circles, targets; corner and
   quarter triangles, triangle pairs; stripes, frames, 4-square grids).

   Interaction (canvas): pointer lens grows/rotates shapes and "paints" the
   hidden mural into empty cells; click/tap sends a ripple that moves each
   tile to the next theme (of -> by -> with), keeping its level of detail. Respects prefers-reduced-motion
   (no drift; ripples apply instantly).
   ========================================================================== */
(function (global) {
  "use strict";

  var COLORS = {
    ink: "#231f23", magenta: "#b72c69", paper: "#f0eee9", teal: "#138e9e",
    green: "#57d333", lime: "#b1ee0b", grey: "#8d878b", dim: "#4a434a"
  };

  // Each theme has a plain base shape and detailed variants built from it.
  // The "detail" option (0..1) sets how often a variant replaces the base.
  var FAMILIES = {
    of:      { colors: ["magenta", "magenta", "magenta", "magenta", "lime"], bases: ["circle"],           variants: ["ring", "dots", "half", "target"] },
    by:      { colors: ["green", "green", "green", "lime", "lime"],          bases: ["triangle"],         variants: ["corner", "quarter", "tripair"] },
    with:    { colors: ["teal", "teal", "teal", "teal", "paper"],           bases: ["square"],           variants: ["stripes", "frame", "grid"] },
    neutral: { colors: ["dim", "dim", "grey", "paper"],                    bases: ["circle", "square"], variants: ["dots", "ring", "grid"] }
  };
  var THEMES = ["of", "by", "with"];                  // ripple cycles of -> by -> with
  var ROTATABLE = { triangle: 1, corner: 1, quarter: 1, half: 1, stripes: 1, tripair: 1 };

  /* ---------- seeded randomness + value noise ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash3(a, b, c) {
    var h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function makeNoise(seed) {
    var rnd = mulberry32(seed);
    var perm = new Uint16Array(512), vals = new Float32Array(256), p = [], i;
    for (i = 0; i < 256; i++) { p[i] = i; vals[i] = rnd(); }
    for (i = 255; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255];
    function v(x, y) { return vals[perm[(x & 255) + perm[y & 255]]]; }
    function fade(t) { return t * t * (3 - 2 * t); }
    function n(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      var u = fade(xf), w = fade(yf);
      var a = v(xi, yi), b = v(xi + 1, yi), c = v(xi, yi + 1), d = v(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
    }
    return function fbm(x, y) { return n(x, y) * .62 + n(x * 2.07, y * 2.07) * .27 + n(x * 4.13, y * 4.13) * .11; };
  }

  /* ---------- glyph geometry (shared by canvas + SVG) ----------
     Local coordinates, cell centre = (0,0), s = half cell size. */
  function glyphGeom(kind, s) {
    var k = s * .86;
    switch (kind) {
      case "circle":  return [{ t: "circle", x: 0, y: 0, r: k }];
      case "ring":    return [{ t: "ring", r1: k, r2: k * .46 }];
      case "dots":    var d = s * .44, r = s * .3;
                      return [{ t: "circle", x: -d, y: -d, r: r }, { t: "circle", x: d, y: -d, r: r }, { t: "circle", x: -d, y: d, r: r }, { t: "circle", x: d, y: d, r: r }];
      case "half":    return [{ t: "sector", x: 0, y: k * .45, r: k, a0: Math.PI, a1: Math.PI * 2 }];
      case "quarter": return [{ t: "sector", x: -k, y: k, r: k * 2, a0: -Math.PI / 2, a1: 0 }];
      case "triangle":return [{ t: "poly", pts: [[0, -k], [k, k * .78], [-k, k * .78]] }];
      case "corner":  return [{ t: "poly", pts: [[-k, -k], [k, k], [-k, k]] }];
      case "square":  return [{ t: "rect", x: -k, y: -k, w: 2 * k, h: 2 * k }];
      case "frame":   return [{ t: "frame", o: k, i: k * .48 }];
      case "target":  return [{ t: "ring", r1: k, r2: k * .66 }, { t: "circle", x: 0, y: 0, r: k * .36 }];
      case "tripair": return [{ t: "poly", pts: [[-k * .5, -k * .8], [0, k * .8], [-k, k * .8]] }, { t: "poly", pts: [[k * .5, k * .8], [0, -k * .8], [k, -k * .8]] }];
      case "grid":    var a = k * .42, e = k * .5;
                      return [{ t: "rect", x: -e - a, y: -e - a, w: 2 * a, h: 2 * a }, { t: "rect", x: e - a, y: -e - a, w: 2 * a, h: 2 * a }, { t: "rect", x: -e - a, y: e - a, w: 2 * a, h: 2 * a }, { t: "rect", x: e - a, y: e - a, w: 2 * a, h: 2 * a }];
      case "stripes": var h = k * .38, g = (2 * k - 3 * h) / 2;
                      return [{ t: "rect", x: -k, y: -k, w: 2 * k, h: h }, { t: "rect", x: -k, y: -k + h + g, w: 2 * k, h: h }, { t: "rect", x: -k, y: k - h, w: 2 * k, h: h }];
    }
    return [];
  }

  function themeOf(kind) {
    if (kind === "circle" || kind === "ring" || kind === "dots" || kind === "half" || kind === "target") return 0;
    if (kind === "triangle" || kind === "corner" || kind === "quarter" || kind === "tripair") return 1;
    return 2;
  }

  /* ---------- composition ---------- */
  function generate(cols, rows, o) {
    var mass = makeNoise(o.seed), fam = makeNoise(o.seed * 7 + 13);
    var cells = [], famVals = [], c, r;
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) famVals.push(fam(c * .055 + 31, r * .055 + 17));
    // quantiles -> even share of each family whatever the seed
    var sorted = famVals.slice().sort(function (a, b) { return a - b; });
    function q(p) { return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]; }
    var mix = o.mix || DEFAULTS.mix;
    var tot = (mix.of || 0) + (mix.by || 0) + (mix["with"] || 0) + (mix.neutral || 0) || 1;
    var c1 = (mix.of || 0) / tot, c2 = c1 + (mix.by || 0) / tot, c3 = c2 + (mix["with"] || 0) / tot;
    function cut(c) { return c <= 0 ? -1 : c >= .9999 ? 2 : q(c); }
    var cuts = [cut(c1), cut(c2), cut(c3)];
    var order = ["of", "by", "with", "neutral"];

    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      var i = r * cols + c;
      var fv = famVals[i];
      var family = fv < cuts[0] ? order[0] : fv < cuts[1] ? order[1] : fv < cuts[2] ? order[2] : order[3];
      var bx = Math.floor(c / 2), by = Math.floor(r / 2); // 2x2 blocks read as tiles, like the mural
      var oddCell = hash3(c, r, o.seed + 99) < .14;     // a few tiles break their block's colour
      cells.push({
        c: c, r: r, family: family,
        hDetail: hash3(bx, by, o.seed),                  // variant vs base (compared with o.detail)
        hVariant: hash3(bx, by, o.seed + 21),            // which variant / base
        hColor: oddCell ? hash3(c, r, o.seed + 3) : hash3(bx, by, o.seed + 5),
        orientIdx: Math.floor(hash3(bx, by, o.seed + 11) * 4),
        noiseX: c * .085, noiseY: r * .085, shift: 0, lastRipple: -1,
        vis: 0, h: 0, pop: 0
      });
    }
    return { cells: cells, mass: mass };
  }

  function pickGlyph(familyName, cell, detail) {
    var F = FAMILIES[familyName];
    if (F.variants.length && cell.hDetail < detail) return F.variants[Math.floor(cell.hVariant * F.variants.length)];
    return F.bases[Math.floor(cell.hVariant * F.bases.length)];
  }
  // family after ripples: of -> by -> with -> of ... (neutral tiles join by their shape)
  function familyFor(cell, detail) {
    if (!cell.shift) return cell.family;
    var start = cell.family === "neutral" ? themeOf(pickGlyph("neutral", cell, detail)) : THEMES.indexOf(cell.family);
    return THEMES[(start + cell.shift) % 3];
  }
  function glyphFor(cell, detail) { return pickGlyph(familyFor(cell, detail), cell, detail); }
  function colorNameFor(cell, detail) {
    var F = FAMILIES[familyFor(cell, detail)];
    return F.colors[Math.floor(cell.hColor * F.colors.length)];
  }
  function orientFor(cell, kind) { return ROTATABLE[kind] ? cell.orientIdx : 0; }

  function isOnStatic(model, cell, o) {
    return model.mass(cell.noiseX, cell.noiseY) > .26 + (1 - o.density) * .5;
  }
  function fillFor(cell, o) {
    var name = colorNameFor(cell, o.detail);
    if ((o.ground === "paper" || o.light) && name === "paper") return COLORS.dim; // keep light tiles visible on light grounds
    return COLORS[name];
  }
  function withDefaults(opts) {
    var o = {}, k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in opts || {}) o[k] = opts[k];
    return o;
  }

  /* ---------- canvas renderer ---------- */
  function drawPrims(ctx, prims) {
    for (var i = 0; i < prims.length; i++) {
      var p = prims[i];
      ctx.beginPath();
      if (p.t === "circle") { ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
      else if (p.t === "ring") { ctx.arc(0, 0, p.r1, 0, Math.PI * 2); ctx.moveTo(p.r2, 0); ctx.arc(0, 0, p.r2, 0, Math.PI * 2, true); ctx.fill("evenodd"); }
      else if (p.t === "sector") { ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, p.r, p.a0, p.a1); ctx.closePath(); ctx.fill(); }
      else if (p.t === "poly") { ctx.moveTo(p.pts[0][0], p.pts[0][1]); for (var j = 1; j < p.pts.length; j++) ctx.lineTo(p.pts[j][0], p.pts[j][1]); ctx.closePath(); ctx.fill(); }
      else if (p.t === "rect") { ctx.rect(p.x, p.y, p.w, p.h); ctx.fill(); }
      else if (p.t === "frame") { ctx.rect(-p.o, -p.o, 2 * p.o, 2 * p.o); ctx.rect(-p.i, -p.i, 2 * p.i, 2 * p.i); ctx.fill("evenodd"); }
    }
  }

  var DEFAULTS = {
    cell: 32, gap: .1, density: .5, seed: 27, ground: "ink", motion: true,
    interactive: true, lens: 120, paint: true, ripple: true, speed: 1, opacity: 1, fadeLeft: 0,
    mix: { of: .28, by: .25, "with": .29, neutral: .18 },       // share of each theme band
    detail: .3,                                                 // 0 = plain shapes only, 1 = all detailed variants
    light: false,                                               // transparent ground over a light page
    ignore: "a, button, input, select, textarea, label, iframe" // clicks on these don't ripple
  };

  function create(canvas, options) {
    var o = {}, k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    for (k in options || {}) o[k] = options[k];

    var reduce = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches && !/[?&]motion=on\b/.test(global.location.search);
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, dpr = 1, cols = 0, rows = 0, model = null;
    var pointer = { x: -9999, y: -9999, inside: false };
    var ripples = [], rippleId = 0, raf = 0, t0 = performance.now(), visible = true, destroyed = false;

    function layout() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(global.devicePixelRatio || 1, 2);
      W = Math.max(1, rect.width); H = Math.max(1, rect.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cols = Math.ceil(W / o.cell); rows = Math.ceil(H / o.cell);
      model = generate(cols, rows, o);
      if (reduce || !o.motion) settle();
      kick();
    }
    function settle() { // instant final state (no growing-in)
      var time = 0;
      model.cells.forEach(function (cell) { cell.vis = target(cell, time) ? 1 : 0; });
    }
    function target(cell, time) {
      var drift = (o.motion && !reduce) ? time * .018 * o.speed : 0;
      var m = model.mass(cell.noiseX + drift * .6, cell.noiseY - drift);
      var thr = 1 - o.density;                       // density 0..1
      var edge = o.fadeLeft ? Math.max(0, 1 - (cell.c * o.cell) / (W * o.fadeLeft)) : 0; // keep text side calm
      return m > .26 + thr * .5 + edge * .35;
    }

    function frame(now) {
      raf = 0;
      if (destroyed) return;
      var time = (now - t0) / 1000;
      var s = o.cell / 2, active = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (o.ground === "none") ctx.clearRect(0, 0, W, H);
      else { ctx.fillStyle = o.ground === "paper" ? COLORS.paper : COLORS.ink; ctx.fillRect(0, 0, W, H); }
      ctx.globalAlpha = 1;

      for (var i = 0; i < model.cells.length; i++) {
        var cell = model.cells[i];
        var cx = cell.c * o.cell + s, cy = cell.r * o.cell + s;

        // visibility eases toward the drifting mural
        var want = target(cell, time) ? 1 : 0;
        cell.vis += (want - cell.vis) * (reduce ? 1 : .08);
        if (Math.abs(want - cell.vis) > .01) active = true;

        // pointer lens
        var lensT = 0;
        if (o.interactive && pointer.inside) {
          var dx = cx - pointer.x, dy = cy - pointer.y, d = Math.sqrt(dx * dx + dy * dy);
          lensT = Math.max(0, 1 - d / o.lens);
        }
        cell.h += (lensT - cell.h) * (reduce ? 1 : .16);
        if (cell.h > .005 || lensT > 0) active = true;

        // ripples
        cell.pop *= .88;
        for (var j = 0; j < ripples.length; j++) {
          var rp = ripples[j], age = (now - rp.t) / 1000;
          var rx = cx - rp.x, ry = cy - rp.y, rd = Math.sqrt(rx * rx + ry * ry);
          var front = reduce ? 1e9 : age * 520;
          if (rd < front && cell.lastRipple < rp.id) { cell.lastRipple = rp.id; cell.shift++; cell.pop = 1; }
        }
        if (cell.pop > .01) active = true;

        var paint = o.paint ? cell.h * (1 - cell.vis) : 0;     // reveal hidden cells under the pointer
        var amount = Math.max(cell.vis, paint);
        if (amount < .02) continue;

        var kind = glyphFor(cell, o.detail);
        var scale = amount * (1 - o.gap) * (1 + cell.h * .32 + cell.pop * .35);
        var rot = (orientFor(cell, kind) * Math.PI / 2) + (ROTATABLE[kind] || kind === "square" || kind === "grid" ? cell.h * Math.PI / 2 : 0) + cell.pop * .6;
        ctx.globalAlpha = o.opacity * (paint > cell.vis ? .85 : 1);
        ctx.fillStyle = (cell.h > .55 && cell.vis > .5) ? COLORS.lime : fillFor(cell, o);
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(scale, scale);
        drawPrims(ctx, glyphGeom(kind, s));
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ripples = ripples.filter(function (rp) { return now - rp.t < 4000; });
      if (ripples.length) active = true;
      if ((o.motion && !reduce) || active) kick();
    }
    function kick() { if (!raf && visible && !destroyed) raf = global.requestAnimationFrame(frame); }

    function toLocal(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    function onMove(e) { var p = toLocal(e); pointer.x = p.x; pointer.y = p.y; pointer.inside = true; kick(); }
    function onLeave() { pointer.inside = false; kick(); }
    function onDown(e) {
      if (!o.ripple) return;
      if (o.ignore && e.target && e.target.closest && e.target.closest(o.ignore)) return;
      var p = toLocal(e);
      ripples.push({ x: p.x, y: p.y, t: performance.now(), id: rippleId++ });
      kick();
    }
    var host = o.eventTarget || canvas;
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("pointerdown", onDown);

    var ro = global.ResizeObserver ? new ResizeObserver(function () { layout(); }) : null;
    if (ro) ro.observe(canvas); else global.addEventListener("resize", layout);
    var io = global.IntersectionObserver ? new IntersectionObserver(function (en) { visible = en[0].isIntersecting; kick(); }) : null;
    if (io) io.observe(canvas);

    layout();

    return {
      set: function (opts) {
        var regen = false;
        for (var key in opts) { if (key === "cell" || key === "seed") regen = true; o[key] = opts[key]; }
        if (regen) layout(); else kick();
      },
      reseed: function (seed) { o.seed = seed == null ? Math.floor(Math.random() * 1e6) : seed; layout(); return o.seed; },
      ripple: function (x, y) { ripples.push({ x: x, y: y, t: performance.now(), id: rippleId++ }); kick(); },
      options: function () { return o; },
      destroy: function () {
        destroyed = true; if (raf) global.cancelAnimationFrame(raf);
        host.removeEventListener("pointermove", onMove); host.removeEventListener("pointerleave", onLeave); host.removeEventListener("pointerdown", onDown);
        if (ro) ro.disconnect(); if (io) io.disconnect();
      }
    };
  }

  /* ---------- exact-size still image on a canvas (PNG export) ----------
     opts.width/height = output size in px; opts.scale = pixel multiplier */
  function renderStatic(canvas, opts) {
    var o = withDefaults(opts);
    var W = o.width || 1200, H = o.height || 800, k = o.scale || 1, s = o.cell / 2;
    canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (o.ground !== "none") { ctx.fillStyle = o.ground === "paper" ? COLORS.paper : COLORS.ink; ctx.fillRect(0, 0, W, H); }
    var model = generate(Math.ceil(W / o.cell), Math.ceil(H / o.cell), o);
    model.cells.forEach(function (cell) {
      if (!isOnStatic(model, cell, o)) return;
      var kind = glyphFor(cell, o.detail);
      ctx.fillStyle = fillFor(cell, o);
      ctx.save();
      ctx.translate(cell.c * o.cell + s, cell.r * o.cell + s);
      ctx.rotate(orientFor(cell, kind) * Math.PI / 2);
      ctx.scale(1 - o.gap, 1 - o.gap);
      drawPrims(ctx, glyphGeom(kind, s));
      ctx.restore();
    });
    return canvas;
  }

  /* ---------- static SVG (for CSS backgrounds, print, social) ---------- */
  function n3(v) { return Math.round(v * 100) / 100; }
  function primsToSVG(prims) {
    return prims.map(function (p) {
      if (p.t === "circle") return '<circle cx="' + n3(p.x) + '" cy="' + n3(p.y) + '" r="' + n3(p.r) + '"/>';
      if (p.t === "ring") return '<path fill-rule="evenodd" d="M' + n3(p.r1) + ' 0A' + n3(p.r1) + ' ' + n3(p.r1) + ' 0 1 0 ' + n3(-p.r1) + ' 0A' + n3(p.r1) + ' ' + n3(p.r1) + ' 0 1 0 ' + n3(p.r1) + ' 0ZM' + n3(p.r2) + ' 0A' + n3(p.r2) + ' ' + n3(p.r2) + ' 0 1 0 ' + n3(-p.r2) + ' 0A' + n3(p.r2) + ' ' + n3(p.r2) + ' 0 1 0 ' + n3(p.r2) + ' 0Z"/>';
      if (p.t === "sector") {
        var x0 = p.x + p.r * Math.cos(p.a0), y0 = p.y + p.r * Math.sin(p.a0), x1 = p.x + p.r * Math.cos(p.a1), y1 = p.y + p.r * Math.sin(p.a1);
        var large = (p.a1 - p.a0) > Math.PI ? 1 : 0;
        return '<path d="M' + n3(p.x) + ' ' + n3(p.y) + 'L' + n3(x0) + ' ' + n3(y0) + 'A' + n3(p.r) + ' ' + n3(p.r) + ' 0 ' + large + ' 1 ' + n3(x1) + ' ' + n3(y1) + 'Z"/>';
      }
      if (p.t === "poly") return '<polygon points="' + p.pts.map(function (q) { return n3(q[0]) + "," + n3(q[1]); }).join(" ") + '"/>';
      if (p.t === "rect") return '<rect x="' + n3(p.x) + '" y="' + n3(p.y) + '" width="' + n3(p.w) + '" height="' + n3(p.h) + '"/>';
      if (p.t === "frame") return '<path fill-rule="evenodd" d="M' + n3(-p.o) + ' ' + n3(-p.o) + 'h' + n3(2 * p.o) + 'v' + n3(2 * p.o) + 'h' + n3(-2 * p.o) + 'ZM' + n3(-p.i) + ' ' + n3(-p.i) + 'h' + n3(2 * p.i) + 'v' + n3(2 * p.i) + 'h' + n3(-2 * p.i) + 'Z"/>';
      return "";
    }).join("");
  }
  function toSVG(opts) {
    var o = withDefaults(opts);
    var s = o.cell / 2;
    var cols = o.width ? Math.ceil(o.width / o.cell) : (o.cols || 24);
    var rows = o.height ? Math.ceil(o.height / o.cell) : (o.rows || 12);
    var W = o.width || cols * o.cell, H = o.height || rows * o.cell;
    var model = generate(cols, rows, o);
    var out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '">'];
    if (o.ground !== "none") out.push('<rect width="100%" height="100%" fill="' + (o.ground === "paper" ? COLORS.paper : COLORS.ink) + '"/>');
    model.cells.forEach(function (cell) {
      if (!isOnStatic(model, cell, o)) return;
      var fill = fillFor(cell, o), kind = glyphFor(cell, o.detail);
      var sc = 1 - o.gap;
      out.push('<g fill="' + fill + '" transform="translate(' + (cell.c * o.cell + s) + " " + (cell.r * o.cell + s) + ") rotate(" + orientFor(cell, kind) * 90 + ") scale(" + sc + ')">' + primsToSVG(glyphGeom(kind, s)) + "</g>");
    });
    out.push("</svg>");
    return out.join("");
  }

  var api = { create: create, toSVG: toSVG, renderStatic: renderStatic, COLORS: COLORS, FAMILIES: FAMILIES, DEFAULTS: DEFAULTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.ICoRDPattern = api;
})(typeof window !== "undefined" ? window : globalThis);
