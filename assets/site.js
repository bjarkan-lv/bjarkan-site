/* Bjarkan site: motion + quote form.
   ENDPOINT is the Google Apps Script web app "bjarkan.com form" owned by miks@bjarkan.com (source: _form-backend/Code.gs).
   Empty = the form falls back to opening the visitor's mail program. */
(function () {
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbxIQPuwk-dmBGU5bZDyybwu-3VOdw3UUrqohujHeZ3lWWAj0F_nrmpmCDoxJ3Z-TfPn/exec";
  var EMAIL = "info@bjarkan.com";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;
  root.classList.add("js");
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add("ready"); }); });

  /* 1. Reveal on enter */
  var rv = document.querySelectorAll(".rv");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -12% 0px" });
    rv.forEach(function (el) { io.observe(el); });
  } else { rv.forEach(function (el) { el.classList.add("in"); }); }

  /* 2. Scramble labels once they enter */
  var CH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/[]·";
  function scramble(el) {
    var final = el.textContent, n = final.length, t0 = null, dur = reduce ? 1 : 700;
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur), done = Math.floor(p * n), out = "";
      for (var i = 0; i < n; i++) {
        var c = final[i];
        out += (i < done || c === " ") ? c : CH[(Math.random() * CH.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step); else el.textContent = final;
    }
    requestAnimationFrame(step);
    setTimeout(function () { el.textContent = final; t0 = -1e9; }, dur + 400); // never leave it garbled
  }
  var sc = document.querySelectorAll("[data-scramble]");
  if ("IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { scramble(e.target); so.unobserve(e.target); } });
    }, { threshold: 1 });
    sc.forEach(function (el) { so.observe(el); });
  }

  /* 3. Scroll-lit statements: light each line left to right as it moves up the screen */
  var lit = [].slice.call(document.querySelectorAll(".lit"));
  function paintLit() {
    var vh = window.innerHeight;
    lit.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var p = reduce ? 1 : Math.max(0, Math.min(1, (vh * 0.82 - r.top) / (vh * 0.32)));
      el.style.backgroundPosition = (100 - p * 100) + "% 0";
    });
  }

  /* 4. Nav pill follows the section in view */
  var pill = document.querySelector(".pill"), ind = pill && pill.querySelector(".pill-ind");
  var links = pill ? [].slice.call(pill.querySelectorAll("a[data-sec]")) : [];
  var current = null;
  function moveInd(a) {
    if (!a || a === current) return;
    current = a;
    links.forEach(function (l) { l.classList.toggle("on", l === a); });
    ind.style.left = a.offsetLeft + "px";
    ind.style.width = a.offsetWidth + "px";
  }
  function pickSection() {
    var mid = window.innerHeight * 0.4, best = links[0];
    links.forEach(function (l) {
      var s = document.getElementById(l.getAttribute("data-sec"));
      if (s && s.getBoundingClientRect().top <= mid) best = l;
    });
    moveInd(best);
  }

  /* Image bands drift slower than the page */
  var bands = [].slice.call(document.querySelectorAll(".band img"));
  function paintBands() {
    if (reduce) return;
    var vh = window.innerHeight;
    bands.forEach(function (img) {
      var r = img.parentNode.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = (r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2); // -1..1
      img.style.transform = "translateY(" + (p * 9).toFixed(2) + "%)";
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { paintLit(); paintBands(); if (pill) pickSection(); ticking = false; });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { current = null; onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { current = null; onScroll(); });
  onScroll();

  /* 5. Weld seam across the hero: the torch travels, the bead cools behind it */
  var bead = document.querySelector(".seam-bead"), head = document.querySelector(".seam-head"), seamBox = document.querySelector(".seam");
  if (bead && head) {
    if (reduce) { bead.setAttribute("x2", "1000"); }
    else {
      var WELD = 5200, HOLD = 1800, FADE = 700, CYCLE = WELD + HOLD + FADE, start = null;
      var seam = function (t) {
        if (!start) start = t + 900;
        var k = Math.max(0, t - start) % CYCLE;
        if (k < WELD) {
          var p = k / WELD;
          bead.setAttribute("x2", (p * 1000).toFixed(1));
          bead.style.opacity = 1;
          head.style.left = (p * 100) + "%";
          head.style.setProperty("--trail", Math.min(140, p * seamBox.offsetWidth) + "px");
          var fadeIn = Math.min(1, k / 250);
          head.style.opacity = t < start ? 0 : fadeIn * (0.75 + Math.random() * 0.25);
        } else {
          bead.setAttribute("x2", "1000");
          head.style.opacity = 0;
          bead.style.opacity = k < WELD + HOLD ? 1 : 1 - (k - WELD - HOLD) / FADE;
        }
        requestAnimationFrame(seam);
      };
      requestAnimationFrame(seam);
    }
  }

  /* 6. Contact rows pick the form topic */
  document.querySelectorAll(".row[data-topic]").forEach(function (row) {
    row.addEventListener("click", function () {
      var r = document.querySelector('.topics input[value="' + row.getAttribute("data-topic") + '"]');
      if (r) r.checked = true;
    });
  });

  /* 7. Quote form */
  var form = document.getElementById("rfq");
  if (!form) return;
  var msg = document.getElementById("msg");
  var btn = form.querySelector("button[type=submit]");
  var tx = function (key) { return form.getAttribute("data-" + key) || ""; };
  var show = function (cls, text) { msg.className = "msg " + cls; msg.textContent = text; };

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (form.website.value) return; // honeypot: bots fill hidden fields
    if (!form.checkValidity()) { show("err", tx("msg-invalid")); form.reportValidity(); return; }

    var data = {};
    new FormData(form).forEach(function (v, k) { if (k !== "website" && k !== "consent") data[k] = v; });
    data.lang = document.documentElement.lang;
    data.page = location.href;

    if (!ENDPOINT) {
      var body = Object.keys(data).map(function (k) { return k + ": " + data[k]; }).join("\n");
      location.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent(tx("subject") + " " + data.company) +
                      "&body=" + encodeURIComponent(body);
      show("ok", tx("msg-mailto"));
      return;
    }

    btn.disabled = true;
    // Apps Script web apps send no CORS headers: post text/plain in no-cors mode; a resolved fetch counts as delivered.
    fetch(ENDPOINT, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) })
      .then(function () { form.reset(); show("ok", tx("msg-ok")); })
      .catch(function () { show("err", tx("msg-fail")); })
      .then(function () { btn.disabled = false; });
  });
})();
