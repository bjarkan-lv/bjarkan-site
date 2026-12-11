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

  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { paintLit(); if (pill) pickSection(); ticking = false; });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { current = null; onScroll(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { current = null; onScroll(); });
  onScroll();

  /* 5. Hero drawing: the tool runs the toolpath, then probe readings appear */
  var tp = document.querySelector(".tp-run"), tool = document.querySelector(".tool");
  var marks = [].slice.call(document.querySelectorAll(".hero-art .pm"));
  if (tp && tool && tp.getTotalLength) {
    var L = tp.getTotalLength();
    tp.style.strokeDasharray = L + " " + L;
    if (reduce) { tp.style.strokeDashoffset = 0; marks.forEach(function (m) { m.classList.add("on"); }); }
    else {
      var RUN = 9000, HOLD = 3200, FADE = 900, CYCLE = RUN + HOLD + FADE, t0 = null;
      var cut = function (t) {
        if (!t0) t0 = t + 1100;
        var k = Math.max(0, t - t0) % CYCLE;
        if (k < RUN) {
          var p = k / RUN, pt = tp.getPointAtLength(p * L);
          tp.style.strokeDashoffset = L * (1 - p);
          tp.style.opacity = 1;
          tool.setAttribute("cx", pt.x); tool.setAttribute("cy", pt.y);
          tool.style.opacity = t < t0 ? 0 : 0.8 + Math.random() * 0.2;
          marks.forEach(function (m) { m.classList.toggle("on", p >= parseFloat(m.getAttribute("data-at"))); });
        } else {
          tp.style.strokeDashoffset = 0;
          tool.style.opacity = 0;
          var f = k < RUN + HOLD ? 1 : 1 - (k - RUN - HOLD) / FADE;
          tp.style.opacity = f;
          marks.forEach(function (m) { m.classList.toggle("on", f > 0.5); });
        }
        requestAnimationFrame(cut);
      };
      requestAnimationFrame(cut);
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
