/* Live sky: the top of the portfolio follows the real time and weather in La Union, Philippines.
   Weather from Open-Meteo (free, no key). Fetched once after the page loads, cached 15 minutes,
   4 second timeout, and the page works the same if it fails. Rain only animates while the top
   section is on screen and the tab is visible, capped at 60fps. */
(function () {
  'use strict';
  var LAT = 16.6159, LON = 120.3209, PLACE = 'La Union';
  var API = 'https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,rain,showers,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m' +
    '&daily=sunrise,sunset,moonrise,moonset,moon_phase&timezone=Asia%2FManila&past_days=1&forecast_days=2';
  var KEY = 'ar-wx-v2', TTL = 15 * 60 * 1000, OFF = 'ar-wx-off';
  var off = false; try { off = localStorage.getItem(OFF) === '1'; } catch (e) {}
  var touch = !matchMedia('(hover:hover) and (pointer:fine)').matches;
  var html = document.documentElement;
  var cover = document.querySelector('.cover');
  var sky = document.querySelector('.sky');
  var chipHost = document.querySelector('.wx-host');
  /* landing section only: the rest of the page stays plain so it is easy to read */
  if (!cover || !sky || !chipHost) return;
  var hero = true;
  var page = document.createElement('div');
  page.className = 'wx-page'; page.setAttribute('aria-hidden', 'true');
  page.innerHTML = '<canvas></canvas><div class="wx-flash"></div>';
  cover.appendChild(page);

  var q = new URLSearchParams(location.search);
  var forceSky = null, forceWx = null;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

  var sunrise = 370, sunset = 1050; /* minutes after midnight, replaced by the real times */
  var wx = null;
  var moonEvents = null, moonPhase = 0.25; /* filled from the forecast */

  /* ---------- time in Manila ---------- */
  var partsFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  var showFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' });
  var forceT = (function (v) { var m = /^(\d{1,2}):(\d{2})$/.exec(v || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; })(null);
  function nowMin() {
    if (forceT != null) return forceT;
    var p = partsFmt.formatToParts(new Date()), h = 0, m = 0;
    p.forEach(function (x) { if (x.type === 'hour') h = +x.value % 24; if (x.type === 'minute') m = +x.value; });
    return h * 60 + m;
  }
  function minOf(iso) { var t = String(iso).split('T')[1] || '0:0'; var a = t.split(':'); return (+a[0]) * 60 + (+a[1]); }
  function clock(min) { var h = Math.floor(min / 60), m = min % 60, ap = h < 12 ? 'AM' : 'PM'; return ((h + 11) % 12 + 1) + ':' + (m < 10 ? '0' : '') + m + ' ' + ap; }

  function skyFor(t) {
    if (t >= sunrise - 40 && t < sunrise + 50) return 'dawn';
    if (t >= sunrise + 50 && t < sunset - 45) return 'day';
    if (t >= sunset - 45 && t < sunset + 50) return 'dusk';
    return 'night';
  }

  /* ---------- weather codes (WMO) ---------- */
  function kind(code, rain) {
    if (code >= 95) return 'storm';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if (code === 45 || code === 48) return 'fog';
    if (code === 3 || (code >= 71 && code <= 77) || code === 85 || code === 86) return 'cloudy';
    if (code === 2) return 'partly';
    return rain > 0 ? 'rain' : 'clear';
  }
  function label(code, night) {
    if (code >= 95) return 'Thunderstorm';
    if (code >= 80) return code === 82 ? 'Heavy showers' : 'Rain showers';
    if (code >= 61 && code <= 67) return code >= 65 ? 'Heavy rain' : 'Rain';
    if (code >= 51 && code <= 57) return 'Drizzle';
    if (code === 45 || code === 48) return 'Foggy';
    if (code === 3) return 'Overcast';
    if (code === 2) return 'Partly cloudy';
    if (code === 1) return night ? 'Mostly clear' : 'Mostly sunny';
    return night ? 'Clear night' : 'Sunny';
  }
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z"/>',
    rain: '<path d="M7 15.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 6.5a4.5 4.5 0 0 0 0 9z"/><path d="M8.5 18.5l-1 2.5M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/>',
    storm: '<path d="M7 14.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 5.5a4.5 4.5 0 0 0 0 9z"/><path d="M12.5 15.5l-2.5 3.5h3l-2 3.5"/>',
    fog: '<path d="M4 9h16M6 13h12M4 17h16"/>'
  };
  function niceName(k, night) { return ({ clear: night ? 'Clear night' : 'Sunny', partly: 'Partly cloudy', cloudy: 'Overcast', fog: 'Foggy', rain: 'Rain', storm: 'Thunderstorm' })[k] || k; }
  function icon(k, night) {
    var n = k === 'storm' ? 'storm' : k === 'rain' ? 'rain' : k === 'fog' ? 'fog' : k === 'cloudy' ? 'cloud' : night ? 'moon' : 'sun';
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>';
  }

  /* ---------- the pill under the header ---------- */
  chipHost.innerHTML =
    '<button type="button" class="wx-chip" aria-expanded="false" aria-controls="wx-more">' +
      '<span class="wx-place">' + PLACE + '</span><span class="wx-time"></span>' +
      '<span class="wx-ico"></span><span class="wx-temp"></span><span class="wx-label"></span>' +
    '</button>' +
    '<div class="wx-more" id="wx-more" role="status"></div>';
  var chip = chipHost.querySelector('.wx-chip'), more = chipHost.querySelector('.wx-more');
  var elTime = chip.querySelector('.wx-time'), elIco = chip.querySelector('.wx-ico'), elTemp = chip.querySelector('.wx-temp'), elLabel = chip.querySelector('.wx-label');
  function setOff(v) {
    off = v;
    try { if (v) localStorage.setItem(OFF, '1'); else localStorage.removeItem(OFF); } catch (e) {}
    current.sky = ''; render();
    if (!v && !wx) load();
  }
  chip.addEventListener('click', function () {
    if (touch) {
      var open = chipHost.classList.toggle('open');
      chip.setAttribute('aria-expanded', open ? 'true' : 'false');
    } else setOff(!off);
  });
  more.addEventListener('click', function (e) {
    if (e.target.closest('.wx-switch')) { setOff(!off); chipHost.classList.remove('open'); chip.setAttribute('aria-expanded', 'false'); }
  });
  document.addEventListener('click', function (e) {
    if (!chipHost.contains(e.target) && chipHost.classList.contains('open')) { chipHost.classList.remove('open'); chip.setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- apply state ---------- */
  var current = { sky: '', kind: '' };
  function switchLine() {
    return '<button type="button" class="wx-switch">' + (touch ? 'Tap' : 'Click') + ' to switch ' + (off ? 'on' : 'off') + ' live weather</button>';
  }
  function render() {
    var t = nowMin();
    if (off) {
      html.setAttribute('data-sky', 'off'); html.setAttribute('data-wx', 'off');
      sky.style.setProperty('--so', '0'); sky.style.setProperty('--mo', '0');
      elTime.textContent = clock(t);
      elIco.innerHTML = ''; elTemp.textContent = ''; elLabel.textContent = 'Weather off';
      more.innerHTML = '<strong>' + PLACE + ', Philippines</strong><span>Local time ' + clock(t) + '</span>' + switchLine();
      chipHost.classList.add('ready', 'is-off');
      if (current.sky !== 'off') { current.sky = 'off'; current.kind = ''; rain.set(0, 0, 0, false); storm(false); }
      return;
    }
    chipHost.classList.remove('is-off');
    var s = forceSky || skyFor(t);
    var night = s === 'night';
    var c = wx ? wx.current : null;
    var k = forceWx || (c ? kind(c.weather_code, (c.rain || 0) + (c.showers || 0)) : 'clear');
    var cloud = forceWx ? ({ clear: 5, partly: 45, cloudy: 90, fog: 80, rain: 95, storm: 100 })[k] : (c ? c.cloud_cover : 10);
    var humid = c ? c.relative_humidity_2m : 70;
    if (forceWx === 'fog') humid = 98;

    html.setAttribute('data-sky', s);
    html.setAttribute('data-wx', k);
    sky.style.setProperty('--cloud', String(Math.min(1, Math.max(0, cloud / 100))));
    var haze = String(Math.min(0.85, Math.max(0, (humid - 60) / 40 * 0.45) + (k === 'fog' ? 0.5 : 0)));
    sky.style.setProperty('--haze', haze); page.style.setProperty('--haze', haze);

    placeOrbs(t, s);

    elTime.textContent = clock(t);
    elIco.innerHTML = icon(k, night);
    if (c) {
      elTemp.textContent = Math.round(c.temperature_2m) + '°';
      elLabel.textContent = forceWx ? niceName(k, night) : label(c.weather_code, night);
      more.innerHTML =
        '<strong>Right now in ' + PLACE + ', Philippines</strong>' +
        '<span>Feels like ' + Math.round(c.apparent_temperature) + '°C</span>' +
        '<span>Humidity ' + Math.round(c.relative_humidity_2m) + '%</span>' +
        '<span>Wind ' + Math.round(c.wind_speed_10m) + ' km/h</span>' +
        '<span>Sunrise ' + clock(sunrise) + ' · Sunset ' + clock(sunset) + '</span>' +
        '<span>Moon ' + Math.round((1 - Math.cos(2 * Math.PI * moonPhase)) / 2 * 100) + '% lit</span>' +
        switchLine();
    } else {
      elTemp.textContent = '';
      elLabel.textContent = forceWx ? niceName(k, night) : (night ? 'Night' : s === 'day' ? 'Day' : s === 'dawn' ? 'Sunrise' : 'Sunset');
      more.innerHTML = '<strong>Right now in ' + PLACE + ', Philippines</strong><span>Local time ' + clock(t) + '</span>' + switchLine();
    }
    chipHost.classList.add('ready');

    if (s !== current.sky || k !== current.kind) {
      current.sky = s; current.kind = k;
      rain.set(k === 'storm' ? 1 : k === 'rain' ? (c && c.precipitation > 2.5 ? 0.85 : c && c.weather_code <= 57 ? 0.35 : 0.6) : 0, c ? c.wind_speed_10m : 8, c ? c.wind_direction_10m : 90, night);
      stars.build();
      storm(k === 'storm');
    }
  }

  /* ---------- sun and moon follow the real clock ----------
     Facing south from La Union, east is on the left: both rise on the left, arc over the top of
     the sky and set on the right. The sun uses today's sunrise and sunset; the moon uses its own
     moonrise and moonset, and is drawn in tonight's real phase. */
  var portrait = cover.querySelector('.cover-character img');
  var sunEl = sky.querySelector('.sky-orb'), moonEl = sky.querySelector('.sky-moon');
  var moonLit = moonEl ? moonEl.querySelector('.moon-lit') : null;
  var geo = null;
  function measure() {
    var word = cover.querySelector('h1'), chipBox = chip.getBoundingClientRect();
    var cr = cover.getBoundingClientRect();
    if (!sunEl || !cr.width) return;
    var disc = sunEl.offsetWidth * 0.28;
    var top = chipBox.bottom - cr.top + disc / 2 + 8;           /* highest point: just under the time pill */
    var wordBox = word ? word.getBoundingClientRect() : null;
    var low = wordBox ? wordBox.top - cr.top + wordBox.height * 0.3 : cr.height * 0.45; /* the horizon */
    if (low - top < 80) low = top + 80;
    geo = { left: Math.max(disc, cr.width * 0.07), right: cr.width - Math.max(disc, cr.width * 0.07), top: top, low: low };
  }
  function arc(p) {
    /* p: 0 at rising, 0.5 at the highest point, 1 at setting (a little past either end sits below the horizon) */
    var x = geo.left + (geo.right - geo.left) * p;
    var y = geo.low - (geo.low - geo.top) * Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
    if (p < 0) y = geo.low - p * 220; else if (p > 1) y = geo.low + (p - 1) * 220;
    return { x: Math.round(x), y: Math.round(y) };
  }
  function moonPath(f) {
    /* f: 0 new moon, 0.5 full, 1 new again. Waxing is lit on the right. */
    var c = Math.cos(2 * Math.PI * f), rx = Math.abs(c) * 50;
    if (f < 0.5) return 'M50 0A50 50 0 0 1 50 100A' + rx + ' 50 0 0 ' + (c > 0 ? 0 : 1) + ' 50 0Z';
    return 'M50 0A50 50 0 0 0 50 100A' + rx + ' 50 0 0 ' + (c > 0 ? 1 : 0) + ' 50 0Z';
  }
  function moonNow(t) {
    if (!moonEvents) return null;
    var rise = null;
    for (var i = 0; i < moonEvents.length; i++) {
      var e = moonEvents[i];
      if (e.rise && e.t <= t) rise = e.t;
      if (!e.rise && rise != null && e.t > rise) {
        if (t < e.t) return (t - rise) / (e.t - rise);
        rise = null;
      }
    }
    return null;
  }
  function placeOrbs(t, s) {
    if (!geo) measure();
    if (!geo) return;
    var night = s === 'night';
    /* sun */
    var ps = (t - sunrise) / (sunset - sunrise);
    if (forceSky === 'dawn') ps = 0.04; else if (forceSky === 'dusk') ps = 0.96; else if (forceSky === 'day') ps = 0.3; else if (forceSky === 'night') ps = -1;
    var sun = arc(ps), sunUp = ps > -0.08 && ps < 1.08;
    sky.style.setProperty('--sx', sun.x + 'px'); sky.style.setProperty('--sy', sun.y + 'px');
    sky.style.setProperty('--so', sunUp ? '1' : '0');
    /* moon */
    var pm = forceSky === 'night' ? 0.3 : moonNow(t);
    if (pm == null && night && !moonEvents) pm = 0.3; /* no forecast yet: keep a moon up at night */
    var moonUp = pm != null;
    if (moonUp) { var m = arc(pm); sky.style.setProperty('--mx', m.x + 'px'); sky.style.setProperty('--my', m.y + 'px'); }
    var lit = (1 - Math.cos(2 * Math.PI * moonPhase)) / 2;
    sky.style.setProperty('--mo', moonUp ? String((night ? 1 : 0.5) * (0.45 + 0.55 * lit)) : '0');
    if (moonLit) moonLit.setAttribute('d', moonPath(moonPhase));
  }
  if (portrait && !portrait.complete) portrait.addEventListener('load', function () { geo = null; render(); });
  var orbW = 0;
  window.addEventListener('resize', function () { if (innerWidth !== orbW) { orbW = innerWidth; geo = null; render(); } }, { passive: true });

  /* ---------- stars: two layers of tiny dots ---------- */
  var stars = {
    w: 0,
    build: function () {
      if (!hero) return;
      var w = cover.clientWidth, h = cover.clientHeight;
      if (w === this.w) return; this.w = w;
      var layers = sky.querySelectorAll('.sky-stars i'), seed = 7;
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      for (var L = 0; L < layers.length; L++) {
        var out = [];
        for (var i = 0; i < 46; i++) out.push(Math.round(rnd() * w) + 'px ' + Math.round(rnd() * h * 0.7) + 'px 0 ' + (rnd() < 0.18 ? '1px' : '0') + ' #fff8e6' + (rnd() < 0.5 ? 'cc' : '88'));
        layers[L].style.boxShadow = out.join(',');
      }
    }
  };

  /* ---------- rain over the landing section ---------- */
  var rain = (function () {
    var cv = page.querySelector('canvas'), ctx = cv.getContext('2d');
    var drops = [], amount = 0, slant = 0, colour = '#8a8566', raf = 0, last = 0, W = 0, H = 0, onScreen = true;
    var dpr = Math.min(window.devicePixelRatio || 1, fine ? 1.5 : 1.25);
    function size() {
      var w = cover.clientWidth, h = cover.clientHeight;
      if (w === W && h <= H) return; /* ignore the phone address bar sliding away */
      W = w; H = h; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make() {
      var n = Math.round(amount * (W < 700 ? 90 : 190));
      drops = [];
      for (var i = 0; i < n; i++) drops.push({ x: Math.random() * W, y: Math.random() * H, l: 10 + Math.random() * 16, v: 9 + Math.random() * 8, a: 0.32 + Math.random() * 0.4 });
    }
    function draw(step) {
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = colour; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i];
        d.y += d.v * step; d.x += d.v * slant * step;
        if (d.y > H) { d.y = -d.l; d.x = Math.random() * (W + 200) - 100; }
        ctx.globalAlpha = d.a;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l * slant, d.y - d.l); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0;
      if (!amount || document.hidden || !onScreen) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / 60 - 2) return;
      var step = last ? Math.min(3, (now - last) / 16.7) : 1; last = now;
      draw(step);
    }
    function go() { if (!raf && amount && onScreen && !document.hidden && !reduce) { last = 0; raf = requestAnimationFrame(frame); } }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; go(); }).observe(cover);
    document.addEventListener('visibilitychange', go);
    window.addEventListener('resize', function () { var w = W; size(); if (W !== w) make(); }, { passive: true });
    return {
      set: function (amt, speed, dir, night) {
        amount = amt; size();
        /* wind from the east pushes rain to the west, and the reverse */
        var east = Math.sin((dir || 0) * Math.PI / 180);
        slant = -Math.max(-0.45, Math.min(0.45, east * (speed || 0) / 45)) || -0.08;
        colour = night ? '#d8d2b6' : '#7d7a58';
        make();
        ctx.clearRect(0, 0, W, H);
        if (reduce && amount) draw(0); /* a still frame of rain for reduced motion */
        go();
      }
    };
  })();

  /* ---------- lightning ---------- */
  var stormTimer = 0;
  function storm(on) {
    clearTimeout(stormTimer);
    if (!on || reduce) return;
    (function next() {
      stormTimer = setTimeout(function () {
        if (!document.hidden) { page.classList.remove('flash'); void page.offsetWidth; page.classList.add('flash'); }
        next();
      }, 5000 + Math.random() * 9000);
    })();
  }

  /* ---------- the sky moves a little with the mouse (desktop only) ---------- */
  if (hero && fine && !reduce) {
    var mx = 0, my = 0, pending = false;
    cover.addEventListener('pointermove', function (e) {
      mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
      if (pending) return; pending = true;
      requestAnimationFrame(function () {
        pending = false;
        sky.style.setProperty('--px', (mx * -26).toFixed(1) + 'px');
        sky.style.setProperty('--py', (my * -16).toFixed(1) + 'px');
      });
    }, { passive: true });
  }

  /* ---------- data ---------- */
  function use(d) {
    wx = d;
    var dl = d.daily;
    if (dl && dl.time) {
      var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
      var ti = dl.time.indexOf(today); if (ti < 0) ti = Math.min(1, dl.time.length - 1);
      if (dl.sunrise && dl.sunrise[ti]) { sunrise = minOf(dl.sunrise[ti]); sunset = minOf(dl.sunset[ti]); }
      if (dl.moon_phase && dl.moon_phase[ti] != null) moonPhase = dl.moon_phase[ti];
      if (dl.moonrise) {
        moonEvents = [];
        dl.time.forEach(function (day, i) {
          var off = (i - ti) * 1440;
          if (dl.moonrise[i]) moonEvents.push({ t: off + minOf(dl.moonrise[i]), rise: true });
          if (dl.moonset[i]) moonEvents.push({ t: off + minOf(dl.moonset[i]), rise: false });
        });
        moonEvents.sort(function (a, b) { return a.t - b.t; });
      }
    }
    render();
  }
  function load() {
    if (off) return;
    try {
      var c = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (c && Date.now() - c.t < TTL) { use(c.d); return; }
    } catch (e) {}
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 4000);
    fetch(API, ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      clearTimeout(to);
      if (!d || !d.current) return;
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
      use(d);
    }).catch(function () { clearTimeout(to); });
  }

  render();
  setInterval(render, 20000);
  setInterval(function () { try { sessionStorage.removeItem(KEY); } catch (e) {} load(); }, 30 * 60 * 1000);
  if (document.readyState === 'complete') setTimeout(load, 300); else window.addEventListener('load', function () { setTimeout(load, 300); });

})();
