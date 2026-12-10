(function () {
  // mobile menu
  var btn = document.querySelector('.menu-btn');
  var nav = document.querySelector('.nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
      document.body.classList.toggle('menu-open', open);
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        document.body.classList.remove('menu-open');
      }
    });
  }

  // hero slideshow (sliding)
  var hero = document.querySelector('.hero');
  if (hero) {
    var track = hero.querySelector('.track');
    var dots = hero.querySelectorAll('.dots button');
    var n = track.children.length;                    // real slides
    track.appendChild(track.children[0].cloneNode(true)); // clone of first slide for a seamless loop
    track.lastElementChild.setAttribute('aria-hidden', 'true');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var pos = 0, busy = false, timer, guard;

    var setPos = function (p, animate) {
      track.style.transition = animate && !reduced ? '' : 'none';
      track.style.transform = 'translateX(-' + (p * 100) + '%)';
      pos = p;
    };
    var lightTimer, animated = false;
    var update = function () {
      var i = ((pos % n) + n) % n;
      dots.forEach(function (d, k) { d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      clearTimeout(lightTimer);
      var apply = function () {
        hero.classList.toggle('light', i === 0);
        document.body.classList.toggle('on-light', i === 0);
      };
      if (reduced || !animated) apply(); else lightTimer = setTimeout(apply, 450); // switch menu colour mid-slide
    };
    var finish = function () {
      clearTimeout(guard);
      if (pos >= n) setPos(0, false);
      busy = false;
    };
    var move = function (target) {
      if (busy) return;
      busy = true;
      setPos(target, true);
      animated = true;
      update();
      if (reduced) finish(); else guard = setTimeout(finish, 1300);
    };
    track.addEventListener('transitionend', function (e) {
      if (e.target === track && e.propertyName === 'transform') finish();
    });
    var next = function () { move(pos + 1); };
    var prev = function () {
      if (busy) return;
      if (pos === 0) { setPos(n, false); track.getBoundingClientRect(); }
      move(pos - 1);
    };
    var start = function () {
      clearInterval(timer);
      if (reduced) return;
      timer = setInterval(next, 5500);
    };
    dots.forEach(function (d, k) { d.addEventListener('click', function () { move(k); start(); }); });
    var pb = hero.querySelector('.prev'), nb = hero.querySelector('.next');
    if (pb) pb.addEventListener('click', function () { prev(); start(); });
    if (nb) nb.addEventListener('click', function () { next(); start(); });

    // swipe on touch screens
    var x0 = null;
    hero.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { (dx < 0 ? next : prev)(); start(); }
    }, { passive: true });

    animated = false; update(); start();
  }

  // home: logo reveal scrubbed by scroll, then docked into the top band
  var reveal = document.getElementById('reveal');
  var cvs = document.querySelector('.reveal-logo');
  var head = document.querySelector('.site-header.home');
  if (reveal && cvs && head && cvs.getContext) {
    var COUNT = 143, AR = 3540 / 1420;                       // frames, crop aspect
    var WM = { l: 41 / 3540, t: 442 / 1420, w: 3458 / 3540, ar: 3458 / 556 }; // wordmark box in the last frame
    var ctx = cvs.getContext('2d');
    var bandImg = head.querySelector('.band-logo img');
    var cue = reveal.querySelector('.scroll-cue');
    var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var frames = [], set = null, cur = -1, want = 0, ticking = false;
    var root = document.documentElement, loader = document.getElementById('loader');
    var gate = root.classList.contains('loading');           // page is held on the loader until all frames are ready
    var pageLoaded = document.readyState === 'complete', fontsReady = !document.fonts;
    var lockTouch = function (e) { e.preventDefault(); };
    if (gate) {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
      document.addEventListener('touchmove', lockTouch, { passive: false });
    }
    var release = function () {
      if (!gate) return;
      gate = false;
      document.removeEventListener('touchmove', lockTouch);
      window.scrollTo(0, 0);
      cur = -1; update();
      root.classList.remove('loading');
    };
    var progress = 0, total = 1, doneN = 0;
    var check = function () {
      if (loader) loader.style.setProperty('--prog', Math.min(1, doneN / total).toFixed(3));
      if (gate && doneN >= total && pageLoaded && fontsReady) release();
    };
    window.addEventListener('load', function () { pageLoaded = true; check(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontsReady = true; check(); }, function () { fontsReady = true; check(); });
    setTimeout(release, 15000);                              // never trap the visitor on a very slow connection
    var L = {};                                              // layout numbers, set in measure()

    var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    var smooth = function (a, b, v) { var t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

    var nearest = function (i) {                             // closest frame that has loaded
      for (var k = 0; k < COUNT; k++) {
        if (i - k >= 0 && frames[i - k] && frames[i - k].ok) return i - k;
        if (i + k < COUNT && frames[i + k] && frames[i + k].ok) return i + k;
      }
      return -1;
    };
    var draw = function () {
      var j = nearest(want);
      if (j < 0 || j === cur) return;
      cur = j;
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.drawImage(frames[j].img, 0, 0, cvs.width, cvs.height);
    };
    var load = function (which) {
      if (set === which) return;
      set = which; frames = []; cur = -1;
      var order = [0, COUNT - 1], seen = {}, step;
      for (step = 16; step >= 1; step = step / 2)            // coarse first, then fill in
        for (var i = 0; i < COUNT; i += step) order.push(i);
      order = order.filter(function (i) { if (seen[i]) return false; seen[i] = 1; return true; });
      total = order.length; doneN = 0; check();
      var next = 0, run = function () {
        if (next >= order.length || set !== which) return;
        var i = order[next++], im = new Image(), f = { img: im, ok: false };
        frames[i] = f;
        im.decoding = 'async';
        var done = function () { if (set === which) { doneN++; check(); } run(); };
        im.onload = function () {
          f.ok = true;
          var ready = function () { if (set === which) { cur = -1; draw(); } done(); };
          if (im.decode) im.decode().then(ready, ready); else ready();   // decode now, not mid-scroll
        };
        im.onerror = done;
        im.src = 'images/reveal/' + which + '/' + ('00' + i).slice(-3) + '.webp';
      };
      for (var c = 0; c < 6; c++) run();
    };

    // Phone browsers slide the address bar away while scrolling, which changes
    // window.innerHeight a moment later and made the logo jump. Lay out against the
    // small viewport (bar showing) instead: it stays the same whether the bar is in or out.
    var probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    var viewH = function () { return Math.round(probe.getBoundingClientRect().height) || window.innerHeight; };
    var lastW = -1, lastH = -1;

    var measure = function () {
      var vw = document.documentElement.clientWidth, vh = viewH(), small = vw < 700;
      lastW = vw; lastH = vh;
      var cw = Math.min(vw * (small ? .92 : .86), 1500, vh * (small ? .5 : .64) * AR), ch = cw / AR;
      L.vh = vh; L.cw = cw; L.ch = ch;
      L.cx = (vw - cw) / 2; L.cy = (vh - ch) / 2 + (small ? 0 : vh * .02);
      L.anim = rm.matches ? 0 : vh * (small ? 1.5 : 1.7);    // scroll distance that plays the reveal
      L.hold = rm.matches ? 0 : vh * .3;                      // pause on the finished logo
      L.dock = rm.matches ? 1 : vh * .6;                      // logo travels to the band
      reveal.style.height = (vh + L.anim + L.hold) + 'px';
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(Math.min(cw * dpr, cw * dpr > 1100 ? 1600 : 960));
      cvs.width = w; cvs.height = Math.round(w / AR);
      cvs.style.width = cw + 'px'; cvs.style.height = ch + 'px';
      cvs.style.left = L.cx + 'px'; cvs.style.top = L.cy + 'px';
      load(cw * dpr > 1100 ? 'd' : 'm');
      cur = -1;
    };

    var update = function () {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop;
      var p = L.anim ? clamp(y / L.anim) : 1;
      var d = rm.matches ? (y > L.vh * .4 ? 1 : 0) : clamp((y - L.anim - L.hold) / L.dock);
      want = Math.round(p * (COUNT - 1));
      draw();
      if (cue) cue.style.setProperty('--cue', 1 - clamp(y / (L.vh * .12)));

      // where the wordmark sits now, and where it lands in the band
      var e = ease(d), r = bandImg.getBoundingClientRect();
      var w0 = WM.w * L.cw, l0 = L.cx + WM.l * L.cw, t0 = L.cy + WM.t * L.ch;
      var w1 = r.width, l1 = r.left, t1 = r.top + (r.height - w1 / WM.ar) / 2;
      var w = w0 * Math.pow(w1 / w0, e), l = l0 + (l1 - l0) * e, t = t0 + (t1 - t0) * e;
      var s = w / w0;
      cvs.style.transform = 'translate(' + (l - L.cx - s * WM.l * L.cw) + 'px,' + (t - L.cy - s * WM.t * L.ch) + 'px) scale(' + s + ')';

      var docked = d >= 1;
      cvs.style.visibility = docked ? 'hidden' : '';
      head.classList.toggle('docked', docked);
      head.style.setProperty('--band', smooth(.45, 1, d).toFixed(3));
      head.style.setProperty('--tt', (1 - smooth(.1, .5, d)).toFixed(3));
    };
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

    measure(); update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      // re-lay out only for a real size change (rotation, desktop window), not the address bar
      if (document.documentElement.clientWidth !== lastW || viewH() !== lastH) measure();
      update();
    });
    if (rm.addEventListener) rm.addEventListener('change', function () { measure(); update(); });
  }

  // portfolio filters
  var fbtns = document.querySelectorAll('.filters button');
  var tiles = document.querySelectorAll('.tile');
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-filter');
      fbtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      tiles.forEach(function (t) {
        var cats = (t.getAttribute('data-cat') || '').split(' ');
        t.hidden = !(f === 'all' || cats.indexOf(f) > -1);
      });
    });
  });

  // reveal on scroll
  var items = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }
})();
