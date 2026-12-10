// Logbook: Every Flight — the home page's moving parts.
// 1. The hero: routes out of Lisbon drawing themselves on the app's own map; the phones tilt with the pointer.
// 2. Focus, live: an invented logbook searched as you type, with the app's five-card answer (four here).
// 3. The tour: a pinned phone that changes screen as each feature passes the middle of the screen.
// 4. The number pad. 5. The accent colours. 6. Things rising into view.
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STANDARD = reduce ? 0 : 700, QUICK = reduce ? 0 : 300;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SVG = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVG, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  // Numbers as in the app: up to 4 digits plain, 5 or more grouped with a thin space.
  function grouped(n) { var s = String(n); return s.length < 5 ? s : s.replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function hm(min) { min = Math.round(min); return grouped(Math.floor(min / 60)) + ":" + ("0" + (min % 60)).slice(-2); }

  // A number that flows into the next one instead of jumping (the app's .numericText).
  function flow(node, to, fmt, dur) {
    var from = node._v == null ? to : node._v;
    node._v = to;
    cancelAnimationFrame(node._raf);
    if (!dur || from === to) { node.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var t = Math.min(1, (now - t0) / dur);
      node.textContent = fmt(from + (to - from) * ease(t));
      if (t < 1) node._raf = requestAnimationFrame(step);
    })(t0);
  }

  // ---------- Map helpers ----------
  var M = window.MAP, AP = M.airports, BASE = "LPPT";
  function arcPath(a, b) {
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    var len = Math.sqrt(dx * dx + dy * dy), k = 0.18;
    var cx = mx, cy = my - len * k;
    return "M" + a.x + " " + a.y + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + b.x + " " + b.y;
  }
  function drawIn(path, delay, dur) {
    var L = path.getTotalLength();
    path.style.strokeDasharray = L;
    path.style.strokeDashoffset = L;
    path.getBoundingClientRect();
    path.style.transition = "stroke-dashoffset " + dur + "ms cubic-bezier(.4,0,.2,1) " + delay + "ms";
    path.style.strokeDashoffset = 0;
  }

  // ---------- 1. Hero ----------
  function hero() {
    var host = $("#heroMap");
    if (!host) return;
    var svg = el("svg", { viewBox: "-250 200 1250 720", preserveAspectRatio: "xMidYMid slice" }, host);
    el("path", { d: M.path, fill: "#0f1216", stroke: "#22272f", "stroke-width": "1" }, svg);
    var routes = el("g", {}, svg), dots = el("g", {}, svg);
    var b = AP[BASE];
    var dests = ["LEBL", "EHAM", "LFPG", "EDDM", "EGKK", "LIRF", "GCLP", "LOWW", "EKCH", "EIDW", "LSZH", "LGAV", "ENGM", "LEPA", "LPPR", "LEMD"];
    var accent = function () { return getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(); };
    dests.forEach(function (c, i) {
      var a = AP[c];
      var p = el("path", { d: arcPath(b, a), fill: "none", stroke: "var(--accent)", "stroke-width": "1.6", "stroke-opacity": ".55", "stroke-linecap": "round" }, routes);
      el("circle", { cx: a.x, cy: a.y, r: "3", fill: "#fff", opacity: ".85" }, dots);
      if (!reduce) drawIn(p, 300 + i * 160, 900);
    });
    el("circle", { cx: b.x, cy: b.y, r: "5", fill: "var(--accent)" }, dots);
    // A plane flies one route after another.
    if (reduce) return;
    var plane = el("circle", { r: "4", fill: "#fff" }, svg);
    var trail = el("circle", { r: "14", fill: "var(--accent)", opacity: ".25" }, svg);
    var paths = $$("path", routes), n = 0;
    function fly() {
      var p = paths[n++ % paths.length], L = p.getTotalLength(), t0 = performance.now(), dur = 1800 + L * 3;
      var back = n % 2 === 0;
      (function step(now) {
        var t = Math.min(1, (now - t0) / dur), e = ease(t), pt = p.getPointAtLength((back ? 1 - e : e) * L);
        plane.setAttribute("cx", pt.x); plane.setAttribute("cy", pt.y);
        trail.setAttribute("cx", pt.x); trail.setAttribute("cy", pt.y);
        if (t < 1) requestAnimationFrame(step); else setTimeout(fly, 250);
      })(t0);
    }
    setTimeout(fly, 2600);

    var fan = $("#fan"), tilt = $("#fan .tilt");
    // A little thickness: twelve slices of the phone's body behind each frame.
    document.querySelectorAll("#fan .phone").forEach(function (p) {
      for (var i = 12; i >= 1; i--) {
        var d = document.createElement("i");
        d.className = "slab" + (i === 12 ? " back" : "");
        d.style.setProperty("--i", i);
        p.insertBefore(d, p.firstChild ? p.firstChild : null);
      }
    });
    if (fan && window.matchMedia("(pointer: fine)").matches) {
      // The phones follow the pointer at once: one update per screen frame, no easing.
      // Only letting go eases them back (Motion.standard).
      var hero = document.querySelector(".hero"), px = 0, py = 0, queued = false;
      hero.addEventListener("pointermove", function (e) {
        px = e.clientX; py = e.clientY;
        tilt.classList.remove("settle");
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () {
          queued = false;
          var r = fan.getBoundingClientRect();
          var x = (px - r.left) / r.width - .5, y = (py - r.top) / r.height - .5;
          tilt.style.transform = "rotateY(" + (x * 18 - 4).toFixed(2) + "deg) rotateX(" + (-y * 12 + 2).toFixed(2) + "deg)";
        });
      });
      hero.addEventListener("pointerleave", function () {
        tilt.classList.add("settle");
        tilt.style.transform = "";
      });
    } else if (fan && !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
               !(window.CSS && CSS.supports("animation-timeline: view()") && window.matchMedia("(pointer: coarse)").matches)) {
      // A phone whose browser can't tie the turn to the scroll (site.css does it where it can):
      // the script turns them, easing a little towards where the scroll says, so a flick stays smooth.
      var goal = 0, now = -1, running = false;
      var aim = function () {
        var r = fan.getBoundingClientRect(), vh = window.innerHeight;
        // 0 while the phones' middle is at the foot of the screen, 1 once it reaches the top.
        goal = Math.max(0, Math.min(1, (vh - (r.top + r.height / 2)) / vh));
        if (!running) { running = true; requestAnimationFrame(step); }
      };
      var step = function () {
        now = now < 0 ? goal : now + (goal - now) * .25;
        if (Math.abs(goal - now) < .001) now = goal;
        tilt.style.transform = "rotateY(" + (-16 + now * 36).toFixed(2) + "deg) rotateX(" + (6 - now * 14).toFixed(2) + "deg)";
        if (now !== goal) requestAnimationFrame(step); else running = false;
      };
      window.addEventListener("scroll", aim, { passive: true });
      window.addEventListener("resize", aim);
      aim();
    }
  }

  // ---------- 2. Focus, live ----------
  // An invented logbook: a Lisbon-based A320 pilot, from spring 2023 to today. Same every visit.
  function makeLogbook() {
    var seed = 20260209;
    var rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var W = { LEBL: 10, LEMD: 7, EDDM: 6, EHAM: 6, LFPG: 7, EGKK: 5, LPPR: 5, LPFR: 5, GCLP: 4, LIRF: 4, LSZH: 3, LOWW: 3, EIDW: 3, EKCH: 2, LGAV: 2, ENGM: 1, LEPA: 3 };
    var bag = []; for (var k in W) for (var i = 0; i < W[k]; i++) bag.push(k);
    var regs = [["CS-TXA", "A320"], ["CS-TXB", "A320"], ["CS-TXC", "A320"], ["CS-TXD", "A321"], ["CS-TXE", "A321"], ["CS-TXF", "A320"]];
    var nm = function (a, b) {
      var r = Math.PI / 180, d = Math.acos(Math.min(1, Math.sin(a.lat * r) * Math.sin(b.lat * r) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r)));
      return d * 3440.1;
    };
    var today = new Date(); today = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    var start = Date.UTC(2023, 3, 3), out = [], pf = false;
    for (var day = start; day < today; day += 864e5) {
      var d = new Date(day), m = d.getUTCMonth();
      if (rnd() > (m >= 5 && m <= 8 ? .6 : .46)) continue;
      var t = 300 + Math.floor(rnd() * 11) * 60 + Math.floor(rnd() * 12) * 5;      // first off block, minutes UTC
      var legs = t < 600 && rnd() < .55 ? 2 : 1, reg = regs[Math.floor(rnd() * regs.length)];
      for (var l = 0; l < legs; l++) {
        var dest = bag[Math.floor(rnd() * bag.length)];
        [[BASE, dest], [dest, BASE]].forEach(function (pair) {
          var dist = nm(AP[pair[0]], AP[pair[1]]);
          var block = Math.round(dist / 7.3 + 20 + rnd() * 14);
          var winter = m <= 1 || m >= 10, nightStart = winter ? 1080 : 1230, nightEnd = winter ? 420 : 300;
          var night = 0;
          for (var x = 0; x < block; x += 5) { var c = (t + x) % 1440; if (c >= nightStart || c < nightEnd) night += 5; }
          pf = !pf;
          out.push({ day: d.toISOString().slice(0, 10), year: d.getUTCFullYear(), ms: day, from: pair[0], to: pair[1], block: block, night: Math.min(night, block), reg: reg[0], type: reg[1], pf: pf, nm: dist });
          t += block + 45;
        });
      }
    }
    return { flights: out, today: today };
  }

  function focus() {
    var demo = $("#demo");
    if (!demo) return;
    var LB = makeLogbook(), ALL = LB.flights, TODAY = LB.today;
    var allMin = ALL.reduce(function (s, f) { return s + f.block; }, 0);
    var years = []; ALL.forEach(function (f) { if (years.indexOf(f.year) < 0) years.push(f.year); }); years.sort(function (a, b) { return b - a; });
    var q = $("#q"), box = $("#searchBox"), frames = $("#frames");
    var state = { frame: null, typedFrame: false, unit: "hours", calKey: "", mapKey: "" };
    var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var fmtDay = function (s) { var p = s.split("-"); return +p[2] + " " + MON[+p[1] - 1] + " " + p[0]; };
    var words = function (s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };

    function airportsFor(tok) {
      var t = tok.toUpperCase(), hits = [];
      for (var c in AP) {
        var a = AP[c];
        if (c === t || a.iata === t || (t.length >= 3 && words(a.city).indexOf(words(tok)) === 0) || (t.length === 3 && c.indexOf(t) === 0)) hits.push(c);
      }
      return hits;
    }
    // Every word must match, as in the app's FlightSearch.
    function parse(text) {
      var s = " " + words(text) + " ", r = { tests: [], airports: [], kind: "search", frame: null, label: "", bad: false };
      var periods = [
        [/ last 90 days? /, function (f) { return f.ms > TODAY - 90 * 864e5; }, "Last 90 days"],
        [/ last 12 months? /, function (f) { return f.ms > TODAY - 365 * 864e5; }, "Last 12 months"],
        [/ last month /, (function () { var d = new Date(TODAY); var y = d.getUTCFullYear(), m = d.getUTCMonth() - 1; if (m < 0) { m = 11; y--; } var key = y + "-" + ("0" + (m + 1)).slice(-2); return function (f) { return f.day.slice(0, 7) === key; }; })(), "Last month"],
        [/ this year /, function (f) { return f.year === new Date(TODAY).getUTCFullYear(); }, "This year"]
      ];
      periods.forEach(function (p) { if (p[0].test(s)) { s = s.replace(p[0], " "); r.tests.push(p[1]); r.kind = r.kind === "search" ? "period" : r.kind; r.label = p[2]; } });
      s.trim().split(/\s+/).filter(Boolean).forEach(function (tok) {
        if (/^(19|20)\d\d$/.test(tok)) { r.frame = +tok; return; }
        if (/^a?32[01]$/.test(tok)) { var ty = "A" + tok.replace(/^a/, ""); r.tests.push(function (f) { return f.type === ty; }); r.kind = "type"; r.label = ty; return; }
        if (/^cs-?t/.test(tok)) { var rg = tok.toUpperCase().replace(/^CS-?/, "CS-"); r.tests.push(function (f) { return f.reg.indexOf(rg) === 0; }); r.kind = "aircraft"; r.label = rg; return; }
        if (tok === "night") { r.tests.push(function (f) { return f.night > 0; }); r.label = "Night"; return; }
        if (tok === "pf" || tok === "pm") { var want = tok === "pf"; r.tests.push(function (f) { return f.pf === want; }); r.label = tok.toUpperCase(); return; }
        if (tok === "lisbon" || tok === "lppt" || tok === "lis") { r.airports.push(BASE); r.tests.push(function () { return true; }); return; }
        var hits = airportsFor(tok);
        if (!hits.length) { r.bad = true; return; }
        r.airports.push(hits[0]);
        r.tests.push(function (f) { return hits.indexOf(f.from) >= 0 || hits.indexOf(f.to) >= 0; });
      });
      var ext = r.airports.filter(function (c) { return c !== BASE; });
      if (r.airports.length >= 2) { r.kind = "route"; r.label = r.airports.slice(0, 2).join(" – "); if (ext.length === 1) r.tests.push(function (f) { return f.from === ext[0] || f.to === ext[0]; }); }
      else if (r.airports.length === 1) { r.kind = "airport"; r.label = r.airports[0]; }
      return r;
    }

    function setFrames() {
      frames.innerHTML = "";
      [null].concat(years).forEach(function (y) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "chip"; b.textContent = y == null ? "All time" : y;
        b.setAttribute("aria-pressed", String(state.frame === y));
        b.addEventListener("click", function () { state.frame = y; state.typedFrame = false; run(STANDARD); });
        frames.appendChild(b);
      });
    }

    // The calendar: every day of one year, lit where there were flights.
    var cal = $("#cal");
    function calendar(year, list, dur) {
      var days = {}; list.forEach(function (f) { if (f.year === year) days[f.day] = 1; });
      var key = year + ":" + Object.keys(days).length + ":" + list.length;
      var first = Date.UTC(year, 0, 1), pad = (new Date(first).getUTCDay() + 6) % 7, n = 0;
      var cells = cal.children, need = 53 * 7;
      if (cells.length !== need) { cal.innerHTML = ""; for (var i = 0; i < need; i++) cal.appendChild(document.createElement("i")); }
      var newYear = state.calYear !== year;
      for (var j = 0; j < need; j++) {
        var c = cal.children[j], ms = first + (j - pad) * 864e5, d = new Date(ms);
        var inYear = j >= pad && d.getUTCFullYear() === year, future = ms > TODAY;
        var on = inYear && days[d.toISOString().slice(0, 10)];
        c.className = !inYear || future ? "off" : on ? "on" : "";
        if (newYear && !reduce) { c.style.opacity = 0; }
      }
      if (newYear && !reduce) requestAnimationFrame(function () { requestAnimationFrame(function () { $$("i", cal).forEach(function (c) { c.style.opacity = ""; }); }); });
      state.calYear = year;
      $("#calYear").textContent = year;
      n = Object.keys(days).length;
      $("#calDays").textContent = n + (n === 1 ? " day" : " days") + " with flights";
    }

    // The routes: the app's own drawing, zoomed to the airports (MapFrame), routes drawn one after another.
    var routesHost = $("#routes");
    function routes(list) {
      var pairs = {}, aps = {};
      list.forEach(function (f) { var k = [f.from, f.to].sort().join("-"); pairs[k] = (pairs[k] || 0) + 1; aps[f.from] = aps[f.to] = 1; });
      var keys = Object.keys(pairs), codes = Object.keys(aps);
      $("#routeCount").textContent = keys.length ? keys.length + (keys.length === 1 ? " route · " : " routes · ") + codes.length + " airports" : "";
      var mapKey = keys.sort().join(",");
      if (mapKey === state.mapKey) return;
      state.mapKey = mapKey;
      routesHost.innerHTML = "";
      if (!codes.length) return;
      var xs = codes.map(function (c) { return AP[c].x; }), ys = codes.map(function (c) { return AP[c].y; });
      var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
      var w = Math.max(x1 - x0, 160), h = Math.max(y1 - y0, 90), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      w *= 1.35; h *= 1.45;
      if (w / h < 1.6) w = h * 1.6; else h = Math.max(h, w / 2.2);
      var svg = el("svg", { viewBox: (cx - w / 2) + " " + (cy - h / 2 - h * .04) + " " + w + " " + h, role: "img", "aria-label": keys.length + " routes" }, routesHost);
      el("path", { d: M.path, class: "land" }, svg);
      var s = w / 420;
      keys.forEach(function (k, i) {
        var ab = k.split("-"), a = AP[ab[0]], b = AP[ab[1]];
        if (a.x > b.x) { var t = a; a = b; b = t; }
        var p = el("path", { d: arcPath(a, b), class: "arc", "stroke-width": 2 * s }, svg);
        if (!reduce) drawIn(p, Math.min(i * 70, 500), STANDARD);
      });
      codes.forEach(function (c) {
        el("circle", { cx: AP[c].x, cy: AP[c].y, r: (c === BASE ? 4 : 2.6) * s, class: "ap" }, svg);
        if (codes.length <= 8 || c === BASE) {
          var tx = el("text", { x: AP[c].x + 5 * s, y: AP[c].y - 5 * s, "font-size": 11 * s }, svg);
          tx.style.strokeWidth = 3 * s + "px";
          tx.textContent = c;
        }
      });
    }

    var barsHost = $("#bars");
    function bars(list, frameYear, dur) {
      var by = {}; years.forEach(function (y) { by[y] = { m: 0, n: 0 }; });
      list.forEach(function (f) { by[f.year].m += f.block; by[f.year].n++; });
      var ys = years.slice().reverse(), max = 1;
      ys.forEach(function (y) { max = Math.max(max, state.unit === "hours" ? by[y].m : by[y].n); });
      if (barsHost.children.length !== ys.length) {
        barsHost.innerHTML = "";
        ys.forEach(function () { var d = document.createElement("div"); d.className = "bar"; d.innerHTML = "<b class=num></b><i style='height:0'></i><span></span>"; barsHost.appendChild(d); });
      }
      ys.forEach(function (y, i) {
        var d = barsHost.children[i], v = state.unit === "hours" ? by[y].m : by[y].n;
        d.classList.toggle("now", frameYear == null ? i === ys.length - 1 : y === frameYear);
        flow(d.querySelector("b"), v, state.unit === "hours" ? function (x) { return grouped(Math.round(x / 60)); } : function (x) { return grouped(Math.round(x)); }, dur);
        d.querySelector("i").style.height = Math.max(2, v / max * 110) + "px";
        d.querySelector("span").textContent = y;
      });
    }
    $$(".seg button", demo).forEach(function (b) {
      b.addEventListener("click", function () {
        state.unit = b.dataset.unit;
        $$(".seg button", demo).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        run(STANDARD);
      });
    });

    var ord = function (n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
    function run(dur) {
      var text = q.value.trim(), r = parse(text);
      box.classList.toggle("has", !!q.value);
      if (r.frame != null) { state.frame = years.indexOf(r.frame) >= 0 ? r.frame : state.frame; state.typedFrame = true; }
      else if (state.typedFrame) { state.frame = null; state.typedFrame = false; }
      var frame = state.frame;
      setFrames();
      var base = r.bad ? [] : ALL.filter(function (f) { return r.tests.every(function (t) { return t(f); }); });
      var list = frame == null ? base : base.filter(function (f) { return f.year === frame; });
      var inFrame = frame == null ? ALL : ALL.filter(function (f) { return f.year === frame; });
      var min = list.reduce(function (s, f) { return s + f.block; }, 0);
      var sims = 0;

      var kinds = { airport: "Airport · ", route: "Route · ", type: "Type · ", aircraft: "Aircraft · ", period: "", search: "" };
      var label = !text && frame == null ? "Whole logbook" : !text ? "Year · " + frame : r.bad ? "Search" : (kinds[r.kind] || "") + (r.label || "Search");
      $("#kind").textContent = label;
      $("#range").textContent = list.length ? fmtDay(list[0].day) + " – " + fmtDay(list[list.length - 1].day) : "";
      flow($("#total"), min, hm, dur);
      flow($("#count"), list.length, function (x) { x = Math.round(x); return grouped(x) + (x === 1 ? " flight" : " flights"); }, dur);

      var facts = [];
      if (!list.length) facts.push(r.bad ? "No flights match “" + text + "”" : "No flights in this timeframe");
      else {
        var all = inFrame.reduce(function (s, f) { return s + f.block; }, 0);
        if (text && !(r.kind === "period" && !r.airports.length)) facts.push(Math.round(min / all * 100) + " % of all your flying");
        if (r.kind === "airport" && r.airports[0] !== BASE) {
          var cnt = {}; inFrame.forEach(function (f) { if (f.to !== BASE) cnt[f.to] = (cnt[f.to] || 0) + 1; });
          var rank = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).indexOf(r.airports[0]) + 1;
          if (rank) facts.push(ord(rank + 1) + " most visited airport");
        }
        if (r.kind === "route") {
          var bl = list.map(function (f) { return f.block; });
          facts.push("Fastest " + hm(Math.min.apply(0, bl)) + " · slowest " + hm(Math.max.apply(0, bl)));
        }
        var nightMin = list.reduce(function (s, f) { return s + f.night; }, 0);
        if (nightMin) facts.push(hm(nightMin) + " at night");
        var last = Math.round((TODAY - list[list.length - 1].ms) / 864e5);
        facts.push(last === 0 ? "Last flown today" : last === 1 ? "Last flown yesterday" : "Last flown " + last + " days ago");
      }
      $("#factsline").textContent = facts.slice(0, 3).join(" · ");

      var calYear = frame != null ? frame : list.length ? list[list.length - 1].year : years[0];
      calendar(calYear, list, dur);
      routes(list);
      bars(base, frame, dur);
    }

    // The field rolls examples while empty, as in the app.
    var examples = ["Barcelona", "LPPT LEBL", "A321", "last 90 days", "Munich 2025", "CS-TXD", "night", "Gran Canaria"], ex = 0;
    setInterval(function () { if (!q.value && document.activeElement !== q) q.placeholder = examples[ex++ % examples.length]; }, 2200);
    q.placeholder = "Barcelona";

    var quick = $("#quick");
    ["Barcelona", "LPPT LEBL", "A321", "Munich 2025", "last 90 days", "night", "Gran Canaria"].forEach(function (w) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = w;
      b.addEventListener("click", function () {
        q.value = w;
        $$("button", quick).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        run(STANDARD);
      });
      quick.appendChild(b);
    });
    q.addEventListener("input", function () { $$("button", quick).forEach(function (x) { x.setAttribute("aria-pressed", String(x.textContent === q.value)); }); run(QUICK); });
    $("#clear").addEventListener("click", function (e) { e.preventDefault(); q.value = ""; $$("button", quick).forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); run(STANDARD); q.focus(); });
    run(0);
  }

  // ---------- 3. Tour ----------
  function tour() {
    var steps = $$("#steps .step"), stack = $("#stack"), ticks = $("#ticks");
    if (!steps.length || !stack) return;
    var phones = steps.map(function (s) {
      var p = document.createElement("div");
      p.className = "phone";
      p.innerHTML = '<div class="screen"><img src="/shots/' + s.dataset.shot + '.webp" width="828" height="1800" alt="" loading="lazy" decoding="async"></div><img class="frame" src="/frame.webp" width="978" height="2000" alt="">';
      stack.insertBefore(p, ticks);
      var t = document.createElement("i"); ticks.appendChild(t);
      return [p, t];
    });
    function show(i) {
      steps.forEach(function (s, k) { s.classList.toggle("on", k === i); });
      phones.forEach(function (p, k) { p[0].classList.toggle("on", k === i); p[1].classList.toggle("on", k === i); });
    }
    show(0);
    if (!("IntersectionObserver" in window)) { steps.forEach(function (s) { s.classList.add("on"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) show(steps.indexOf(e.target)); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(function (s) { io.observe(s); });
  }

  // ---------- 4. Number pad ----------
  function pad() {
    var ed = $("#editor");
    if (!ed) return;
    var digits = ["", ""], cur = 0, keys = $("#keys");
    function show(i) {
      var d = digits[i], s = (d + "----").slice(0, 4), html = "";
      for (var k = 0; k < 4; k++) { if (k === 2) html += d.length > 2 ? ":" : '<span class="dim">:</span>'; html += s[k] === "-" ? '<span class="dim">0</span>' : s[k]; }
      $("#t" + i).innerHTML = html;
    }
    function valid(d) { return d.length === 4 && +d.slice(0, 2) < 24 && +d.slice(2) < 60; }
    function refresh() {
      show(0); show(1);
      $$(".tbox", ed).forEach(function (b, i) { b.classList.toggle("on", i === cur); });
      var ok = valid(digits[0]) && valid(digits[1]);
      var m = function (d) { return +d.slice(0, 2) * 60 + +d.slice(2); };
      $("#blk").textContent = ok ? hm((m(digits[1]) - m(digits[0]) + 1440) % 1440) : "–:––";
      $("#save").classList.toggle("ready", ok);
      $("#save").textContent = ok ? "Save flight · " + $("#blk").textContent : "Save flight";
    }
    function press(k) {
      $("#saved").textContent = "";
      if (k === "⌫") { if (!digits[cur].length && cur === 1) cur = 0; digits[cur] = digits[cur].slice(0, -1); }
      else if (k === "Next") { cur = 1 - cur; }
      else {
        if (digits[cur].length === 4) { if (cur === 0) cur = 1; else return; }
        var d = digits[cur] + k;
        if (d.length === 1 && +k > 2) d = "0" + k;              // 7 means 07
        if (d.length === 3 && +k > 5) return;                    // minutes up to 59
        if (d.length === 2 && +d > 23) return;
        digits[cur] = d;
        if (d.length === 4 && cur === 0) cur = 1;
      }
      refresh();
    }
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Next", "0", "⌫"].forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = k; if (k === "Next") b.style.fontSize = "16px";
      b.setAttribute("aria-label", k === "⌫" ? "Delete" : k);
      b.addEventListener("click", function () { press(k); });
      keys.appendChild(b);
    });
    $$(".tbox", ed).forEach(function (b, i) { b.addEventListener("click", function () { cur = i; refresh(); }); });
    var seen = false;
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(ed);
    document.addEventListener("keydown", function (e) {
      if (!seen || /input|textarea/i.test(document.activeElement.tagName)) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "Tab" && ed.contains(document.activeElement)) return;
    });
    $("#save").addEventListener("click", function () {
      if (!this.classList.contains("ready")) return;
      $("#saved").textContent = "✓ Saved · LPPT → LEBL · " + $("#blk").textContent + " (only on this page)";
      digits = ["", ""]; cur = 0; refresh();
    });
    refresh();
  }

  // ---------- 5. Accent colours (Settings › Appearance) ----------
  function colours() {
    var host = $("#swatches");
    if (!host) return;
    var list = [["Sky", "#5AD1FF"], ["Indigo", "#818CF8"], ["Violet", "#A78BFA"], ["Pink", "#F472B6"], ["Orange", "#FB923C"], ["Emerald", "#34D399"], ["Mint", "#5EEAD4"], ["White", "#E5E7EB"]];
    var now = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toUpperCase();
    list.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "sw"; b.style.setProperty("--c", c[1]);
      b.setAttribute("aria-label", c[0]); b.title = c[0];
      b.setAttribute("aria-pressed", String(now === c[1]));
      b.addEventListener("click", function () {
        document.documentElement.style.setProperty("--accent", c[1]);
        try { if (c[0] === "Sky") localStorage.removeItem("ef-accent"); else localStorage.setItem("ef-accent", c[1]); } catch (e) {}
        $$(".sw", host).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
      host.appendChild(b);
    });
  }

  // ---------- 6. Rising into view, and the take-off line at the end ----------
  function rise() {
    var items = $$(".rise");
    if (!("IntersectionObserver" in window) || reduce) { items.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (e) { io.observe(e); });
    var t = $("#takeoff");
    if (t) {
      var L = t.getTotalLength(); t.style.strokeDasharray = L; t.style.strokeDashoffset = L;
      new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { drawIn(t, 0, 1400); o.disconnect(); } }).observe(t);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    [hero, focus, tour, pad, colours, rise].forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
  });
})();
