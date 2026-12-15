/* Ahmad Rajeh portfolio: reference-style interactions.
   Leaves live in scene.js and are never paused here. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- reveal with stagger ---------- */
  var reveals = $$('.reveal');
  reveals.forEach(function (el) {
    var sibs = Array.prototype.filter.call(el.parentNode.children, function (c) { return c.classList.contains('reveal'); });
    var i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', Math.min(i * (finePointer ? 0.09 : 0.06), finePointer ? 0.45 : 0.24) + 's');
  });
  $$('.mini-chart i').forEach(function (bar, i) { bar.style.setProperty('--i', i); });

  function onVisible(targets, cb, options) {
    if (!('IntersectionObserver' in window)) { targets.forEach(cb); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); cb(e.target); } });
    }, options || (finePointer ? { threshold: 0.12, rootMargin: '0px 0px -8% 0px' } : { threshold: 0, rootMargin: '0px 0px -12% 0px' }));
    targets.forEach(function (t) { io.observe(t); });
  }
  /* items inside sideways-scrolling rows are revealed with their row */
  var groups = new Map();
  var single = [];
  reveals.forEach(function (el) {
    var row = el.closest('.demo-carousel, .ace-grid');
    if (row) { if (!groups.has(row)) groups.set(row, []); groups.get(row).push(el); }
    else single.push(el);
  });
  onVisible(single, function (el) { el.classList.add('in'); });
  onVisible(Array.from(groups.keys()), function (row) { groups.get(row).forEach(function (el) { el.classList.add('in'); }); });
  onVisible($$('.report-scene'), function (el) { el.classList.add('in'); }, { threshold: 0.25 });

  /* ---------- count-up (restrained) ---------- */
  onVisible($$('[data-count]'), function (el) {
    var end = parseInt(el.getAttribute('data-count'), 10);
    if (reduce || !end) { el.textContent = end; return; }
    var start = null, dur = 1300;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / dur, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }, { threshold: 0.6 });

  /* ---------- draggable tools ribbon ---------- */
  (function () {
    var track = $('.marquee-track'); if (!track) return;
    var band = track.parentElement, run = track.firstElementChild;
    var motion = matchMedia('(prefers-reduced-motion: reduce)');
    var width = 0, x = 0, velocity = -70, drag = null;
    var visible = true, paused = false, raf = 0, last = 0;
    band.tabIndex = 0;
    band.setAttribute('role', 'group');
    band.setAttribute('aria-label', 'Drag or use the left and right arrow keys to browse tools. Space pauses or resumes scrolling.');

    function paintTrack() {
      if (!width) return;
      x %= width;
      if (x > 0) x -= width;
      track.style.transform = 'translate3d(' + x + 'px,0,0)';
    }
    function measure() {
      // Measure the unrotated run, including its trailing gap, for a seamless wrap.
      var next = parseFloat(getComputedStyle(run).width);
      if (!next) return;
      if (width) x *= next / width;
      width = next;
      var copies = 1 + Math.ceil(band.clientWidth / width);
      while (track.childElementCount < copies) {
        var clone = run.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      }
      while (track.childElementCount > copies) track.lastElementChild.remove();
      paintTrack();
    }
    measure();
    if ('ResizeObserver' in window) {
      var sizes = new ResizeObserver(measure);
      sizes.observe(run); sizes.observe(band);
    } else {
      window.addEventListener('resize', measure);
      if (document.fonts) document.fonts.ready.then(measure);
    }

    function tick(now) {
      var dt = Math.max(0, Math.min((now - last) / 1000, .05));
      last = now;
      // Ease a flick in either direction back to the original 70 px/s drift.
      velocity += (-70 - velocity) * (1 - Math.exp(-6 * dt));
      x += velocity * dt;
      paintTrack();
      raf = requestAnimationFrame(tick);
    }
    function syncMotion() {
      cancelAnimationFrame(raf);
      if (drag || !visible || paused || motion.matches) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        syncMotion();
      }).observe(band);
    }
    motion.addEventListener('change', syncMotion);
    syncMotion();

    band.addEventListener('pointerdown', function (e) {
      if (drag || !e.isPrimary || e.button !== 0) return;
      band.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, time: e.timeStamp };
      velocity = 0;
      band.classList.add('is-dragging');
      syncMotion();
    });
    function move(e) {
      if (!drag || drag.id !== e.pointerId) return;
      var dx = e.clientX - drag.x;
      var dt = Math.max(1, e.timeStamp - drag.time);
      var speed = Math.max(-1600, Math.min(1600, dx * 1000 / dt));
      velocity += (speed - velocity) * (1 - Math.exp(-dt / 35));
      drag.x = e.clientX; drag.time = e.timeStamp;
      x += dx;
      paintTrack();
    }
    band.addEventListener('pointermove', move);
    function release(e) {
      if (!drag || (e.type !== 'blur' && e.pointerId !== drag.id)) return;
      // A quick flick can end between frames, before the last move is delivered.
      if (e.type === 'pointerup' && e.clientX !== drag.x) move(e);
      if (e.type !== 'pointerup' || e.timeStamp - drag.time > 80 || motion.matches) velocity = 0;
      drag = null;
      band.classList.remove('is-dragging');
      syncMotion();
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (name) {
      band.addEventListener(name, release);
    });
    window.addEventListener('blur', release);
    band.addEventListener('keydown', function (e) {
      if (drag || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        x += e.key === 'ArrowRight' ? -180 : 180;
        paintTrack();
      } else if (e.key === ' ' && !e.repeat) {
        paused = !paused;
        velocity = -70;
        syncMotion();
      } else return;
      e.preventDefault();
    });
  })();

  /* ---------- scroll progress + parallax ---------- */
  var progress = $('.scroll-progress');
  var parallax = $$('[data-parallax]');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var max = doc.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? (window.scrollY / max).toFixed(4) : 0) + ')';
    if (reduce || !finePointer) return;
    var vh = window.innerHeight;
    parallax.forEach(function (el) {
      var r = el.parentNode.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var amt = parseFloat(el.getAttribute('data-parallax')) || 10;
      var rel = (r.top + r.height / 2 - vh / 2) / vh;
      el.style.setProperty('--py', (-rel * amt * 4).toFixed(1) + 'px');
    });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- cursor, character, magnetic, tilt (fine pointers) ---------- */
  var cursor = $('.arrow-cursor');
  var aceCursor = null;
  var character = $('[data-character]');
  var magnets = $$('.magnetic');
  var tilts = $$('.tilt-art');
  var pointer = null, frame = 0;

  function resetCharacter() {
    if (!character) return;
    character.style.setProperty('--x', '0px');
    character.style.setProperty('--y', '0px');
    character.style.setProperty('--r', '0deg');
  }
  function paint() {
    frame = 0;
    if (!pointer) return;
    var x = pointer.x, y = pointer.y;
    if (character && !reduce) {
      var r = character.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        var nx = ((x - r.left) / r.width - 0.5) * 2, ny = ((y - r.top) / r.height - 0.5) * 2;
        character.style.setProperty('--x', (nx * 7).toFixed(2) + 'px');
        character.style.setProperty('--y', (ny * 4).toFixed(2) + 'px');
        character.style.setProperty('--r', (nx * 0.65).toFixed(3) + 'deg');
      } else resetCharacter();
    }
  }
  if (finePointer) {
    aceCursor = document.createElement('div');
    aceCursor.className = 'ace-cursor'; aceCursor.setAttribute('aria-hidden', 'true');
    aceCursor.innerHTML = '<span><b>A<br>♠</b><i>♠</i></span>';
    document.body.appendChild(aceCursor);
    /* move the drawn cursor straight away (no frame delay) and keep its look in step with what is under it */
    var place = function (x, y) {
      if (cursor) cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      if (aceCursor) aceCursor.style.transform = 'translate3d(' + (x - 6) + 'px,' + (y - 4) + 'px,0)';
    };
    var syncLook = function (target) {
      var t = target && target.closest ? target : null;
      if (cursor) cursor.classList.toggle('over', !!(t && t.closest('a,button,[role=tab],label,summary')));
      doc.classList.toggle('cursor-ace', !!(t && t.closest('#about')));
      /* Let native controls and the ribbon's grab cursor show. */
      doc.classList.toggle('cursor-native', !!(t && t.closest('video,.tool-band')));
    };
    var hideDrawn = function () { doc.classList.remove('custom-cursor'); };
    document.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') { hideDrawn(); return; }
      pointer = { x: e.clientX, y: e.clientY };
      /* over the scrollbar the browser shows its own pointer */
      if (e.clientX >= doc.clientWidth || e.clientY >= doc.clientHeight) { hideDrawn(); return; }
      doc.classList.add('custom-cursor');
      place(e.clientX, e.clientY);
      syncLook(e.target);
      if (!frame) frame = requestAnimationFrame(paint);
    }, { passive: true });
    var resync = function () {
      if (!pointer || !doc.classList.contains('custom-cursor')) return;
      syncLook(document.elementFromPoint(pointer.x, pointer.y));
    };
    window.addEventListener('scroll', function () { requestAnimationFrame(resync); }, { passive: true });
    document.addEventListener('pointerout', function (e) { if (!e.relatedTarget) { resetCharacter(); hideDrawn(); } });
    window.addEventListener('blur', hideDrawn);
    window.addEventListener('scroll', resetCharacter, { passive: true });
    window.addEventListener('blur', resetCharacter);
    document.addEventListener('keydown', function (e) { if (e.key === 'Tab') resetCharacter(); });

    if (!reduce) {
      magnets.forEach(function (m) {
        m.addEventListener('pointermove', function (e) {
          var r = m.getBoundingClientRect();
          var dx = (e.clientX - r.left - r.width / 2) / r.width, dy = (e.clientY - r.top - r.height / 2) / r.height;
          m.style.transform = 'translate(' + (dx * 14).toFixed(1) + 'px,' + (dy * 10).toFixed(1) + 'px)';
        });
        m.addEventListener('pointerleave', function () { m.style.transform = ''; });
      });
      tilts.forEach(function (t) {
        var host = t.parentNode;
        host.addEventListener('pointermove', function (e) {
          var r = t.getBoundingClientRect();
          var dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
          t.style.setProperty('--ty', (dx * 8).toFixed(2) + 'deg');
          t.style.setProperty('--tx', (-dy * 6).toFixed(2) + 'deg');
        });
        host.addEventListener('pointerleave', function () { t.style.setProperty('--tx', '0deg'); t.style.setProperty('--ty', '0deg'); });
      });
    }
  }

  /* ---------- playing cards ---------- */
  $$('.ace-card').forEach(function (card) {
    var back = $('.ace-back', card), front = $('.ace-front', card);
    card.addEventListener('click', function () {
      var on = !card.classList.contains('flipped');
      card.classList.toggle('flipped', on);
      card.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (back) back.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (front) front.setAttribute('aria-hidden', on ? 'true' : 'false');
    });
  });

  /* ---------- collection data ---------- */
  var P = function (label) { return { text: label }; };
  var IMG = function (src) { return { img: src }; };
  var COLLECTIONS = {
    systems: {
      eyebrow: 'SELECTED WORK · SYSTEMS & REPORTING',
      title: 'Systems <em>collection.</em>',
      archive: 'work.html',
      tabs: [['all', 'All'], ['client', 'Client work'], ['product', 'Own products'], ['docs', 'Documents']],
      disclosure: 'Client work is described by scope and approach. No client records are shown, and no results are claimed that cannot be checked. Own products are independent builds.',
      items: [
        { id: 'lead-sync', tab: 'client', colour: '#56532d', type: 'CLIENT WORK · NORTHSTAR', title: 'IntelliKid CRM sync', meta: ['Apps Script', '15-minute sync', '15 schools'],
          papers: [P('CRM records'), P('Record IDs'), P('Google Sheets')],
          eyebrow: 'NORTHSTAR PRESCHOOLS · SEPTEMBER 2025 TO PRESENT', heading: 'The marketing data, connected.',
          summary: 'A scheduled IntelliKid CRM data sync feeds enrolment and KPI reporting across 15 schools.',
          points: ['Apps Script and API workflows move IntelliKid CRM records into Google Sheets on a 15-minute schedule.', 'Stable record IDs, so a change is matched to the existing row rather than added as a new lead.', 'Validation and reconciliation before the data reaches the enrolment funnel and KPI dashboards.'],
          links: [['work/lead-sync.html', 'Read the case study'], ['demos/index.html#crm', 'Run the sync example'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=2124206165', 'Try it in Google Sheets']] },
        { id: 'kpi-dashboard', tab: 'client', colour: '#333820', type: 'CLIENT WORK · NORTHSTAR', title: 'KPI dashboard', meta: ['Google Sheets', 'Meta Ads API', 'Places API'],
          papers: [P('Leads'), P('Enrolment'), P('Reviews')],
          eyebrow: 'NORTHSTAR PRESCHOOLS · SEPTEMBER 2025 TO PRESENT', heading: 'A useful view of the marketing operation.',
          summary: 'Connected reporting for leads, enrolment, campaign activity and reviews.',
          points: ['Google Sheets and Apps Script dashboards using CRM data, Meta Ads and Google Places APIs.', 'Filters that follow the way people ask questions: period, location and channel.', 'Raw counts kept apart from calculated rates, with the same date window and denominator for fair comparisons.'],
          links: [['work/kpi-dashboard.html', 'Read the case study'], ['demos/index.html#reporting', 'Explore the dashboard example'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=2093680986', 'Try it in Google Sheets']] },
        { id: 'lead-funnel', tab: 'client', colour: '#c9a24a', light: true, type: 'CLIENT WORK · NORTHSTAR', title: 'Lead funnel reporting', meta: ['CRM data', 'Locations', 'Follow-up'],
          papers: [IMG('img/docs/funnel-p1.webp'), IMG('img/docs/funnel-p2.webp'), IMG('img/docs/funnel-p3.webp')],
          eyebrow: 'NORTHSTAR PRESCHOOLS · SEPTEMBER 2025 TO PRESENT', heading: 'See the whole lead journey.',
          summary: 'Make sources, statuses and location detail readable enough to support follow-up decisions.',
          points: ['Enrolment and lead funnel reporting built from CRM data.', 'Lead source, centre, creation date and agreed status fields become an overview, location detail and a list of records needing follow-up.', 'Totals reconciled before a funnel is presented; a missing status is shown as a data quality issue.'],
          media: [['img/docs/funnel-p1.webp', 'Sample lead funnel report, page 1'], ['img/docs/funnel-p2.webp', 'Page 2'], ['img/docs/funnel-p4.webp', 'Page 4']],
          links: [['work/lead-funnel.html', 'Read the case study'], ['docs/sample-lead-funnel-report.pdf', 'Open the sample PDF'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=1936155609', 'Try it in Google Sheets']] },
        { id: 'weekly-report', tab: 'client', colour: '#56532d', type: 'REPORTING · 15 SITES', title: 'Automated weekly report', meta: ['Apps Script', 'Scheduled triggers', 'PDF'],
          papers: [IMG('img/docs/weekly-p1.webp'), P('Movers'), P('Next week')],
          eyebrow: 'EARLY YEARS NETWORK · 15 SITES', heading: 'Monday morning, already written.',
          summary: 'Every Monday at six the week’s report writes itself: the numbers, the movers, what needs attention and what happens next.',
          points: ['Week on week comparisons from the live sheet.', 'Cost per lead shown both for paid channels and all in.', 'Thresholds flag what needs attention, and last week’s flags are followed up.'],
          media: [['img/docs/weekly-p1.webp', 'Sample weekly performance report']],
          links: [['work/weekly-report.html', 'Read the case study'], ['docs/sample-weekly-performance-report.pdf', 'Open the sample PDF'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=1026772419', 'Try it in Google Sheets']] },
        { id: 'youtube-report', tab: 'client', colour: '#333820', type: 'CLIENT WORK · ATK', title: 'YouTube reporting', meta: ['2 channels', 'Tubular', 'Emplifi'],
          papers: [P('Weekly'), P('Monthly trends'), P('Creators')],
          eyebrow: 'AMERICA’S TEST KITCHEN · AUGUST 2026 TO PRESENT', heading: 'A clear story behind the channel data.',
          summary: 'Weekly YouTube reporting for two channels, alongside monthly content trends and creator tracking.',
          points: ['Weekly YouTube performance reporting and highlights for two channels.', 'Monthly Trending Content Reports using Tubular and Emplifi exports, plus social reporting and creator tracking.', 'Start with the existing formulas, ranges and layout, then validate before changing how information is shown.'],
          links: [['work/youtube-report.html', 'Read the reporting approach'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=1355188809', 'Try it in Google Sheets']] },
        { id: 'qyxera-hr', tab: 'client', colour: '#6d6a3c', type: 'INTERNAL OPERATIONS', title: 'Slack clock-in workflow', meta: ['Slack', 'Google Sheets', 'Payroll rules'],
          papers: [P('Clock events'), P('Shifts'), P('Exceptions')],
          eyebrow: 'QYXERA · INTERNAL OPERATIONS WORKFLOW', heading: 'Attendance rules made inspectable.',
          summary: 'An internal Slack clock-in and payroll tracking workflow designed around one agency’s process.',
          points: ['Slack clock events become a person and a shift, then break and elapsed time rules, then a reviewed calculation.', 'Overnight shifts, missing clock-outs and breaks are handled with explicit rules and a chance to review.', 'Separate from the Slack Attendance product.'],
          links: [['work/qyxera-hr.html', 'Read the case study'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=610990489', 'Try it in Google Sheets']] },
        { id: 'slack-attendance', tab: 'product', colour: '#c9a24a', light: true, type: 'OWN PRODUCT', title: 'Slack Attendance', meta: ['Next.js', 'Postgres', 'Slack OAuth'],
          papers: [P('Clock in'), P('Shifts'), P('Payroll export')],
          eyebrow: 'OWN PRODUCT', heading: 'Clock in where the team already is.',
          summary: 'Attendance and payroll for teams that already live in Slack, built as a product rather than for one company.',
          points: ['An admin connects the Slack workspace once and the company gets its own tenant.', 'Staff clock in and out from a channel, creating timestamped shift records.', 'Managers use a web dashboard with a payroll export.'],
          links: [['work/slack-attendance.html', 'Read the product page'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=970190208', 'Try it in Google Sheets']] },
        { id: 'paylist', tab: 'product', colour: '#56532d', type: 'OWN PRODUCT', title: 'PayList', meta: ['Next.js', 'TypeScript', 'Postgres'],
          papers: [P('Customers'), P('Reminders'), P('Pay link')],
          eyebrow: 'OWN PRODUCT', heading: 'Recurring payments, chased automatically.',
          summary: 'Small businesses in the Philippines collect a lot of money on repeat: rent, tuition, subscriptions and instalments. PayList does the chasing.',
          points: ['A business adds its customers and what they owe.', 'Reminders go out on schedule and ask the same way every time.', 'Each customer gets a straight answer on how to pay.'],
          links: [['work/paylist.html', 'Read the product page'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=616436289', 'Try it in Google Sheets']] },
        { id: 'bus-track-ph', tab: 'product', colour: '#333820', type: 'OWN PRODUCT', title: 'BUS TRACK PH', meta: ['Next.js', 'MapLibre', 'Phone as GPS'],
          papers: [P('Driver phone'), P('Routes'), P('Live map')],
          eyebrow: 'OWN PRODUCT', heading: 'Live bus tracking without buying hardware.',
          summary: 'Multi-tenant live bus tracking for Philippine operators, built on the assumption that nobody is going to buy GPS hardware.',
          points: ['The driver’s phone sends its position every few seconds over mobile data.', 'Operators set up routes, stops and which bus is on which route.', 'Passengers watch the bus move on a public map for each operator.'],
          links: [['work/bus-track-ph.html', 'Read the product page'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=1070902174', 'Try it in Google Sheets']] },
        { id: 'training-guides', tab: 'docs', colour: '#6d6a3c', type: 'DOCUMENT · 15 SITES', title: 'CRM training guides', meta: ['Technical writing', 'PDF design', 'Process'],
          papers: [IMG('img/docs/training-p1.webp'), P('Five statuses'), P('One standard')],
          eyebrow: 'EARLY YEARS NETWORK · 15 SITES', heading: 'Fixing the data at the point it’s typed.',
          summary: 'No dashboard survives bad input. These guides gave fifteen front desks one shared standard for lead statuses.',
          points: ['Five statuses defined, with examples.', 'The actual form annotated, so the guidance matches what staff see.', 'Data entry habits addressed at the source rather than patched downstream.'],
          media: [['img/docs/training-p1.webp', 'Sample CRM training guide']],
          links: [['work/training-guides.html', 'Read the case study'], ['docs/sample-crm-training-guide.pdf', 'Open the sample PDF'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=886843351', 'Try it in Google Sheets']] },
        { id: 'marketing-plan', tab: 'docs', colour: '#c9a24a', light: true, type: 'DOCUMENT · STRATEGY', title: '12-month marketing plan', meta: ['Strategy', 'Channel planning', 'Measurement'],
          papers: [IMG('img/docs/plan-p1.webp'), P('One job'), P('One measure')],
          eyebrow: 'DOCUMENT SYSTEM · RETAIL PITCH', heading: 'A plan with something taken off it.',
          summary: 'A twelve-month plan written as a pitch, where every quarter has one job, one measure and one thing being stopped.',
          points: ['One job for each quarter, tied to what the year has to produce.', 'A defended budget split based on where the money goes now.', 'A plan sized to the team and budget that actually exist.'],
          media: [['img/docs/plan-p1.webp', 'Marketing plan excerpt']],
          links: [['work/marketing-plan.html', 'Read the case study'], ['docs/sample-marketing-plan-excerpt.pdf', 'Open the excerpt PDF'], ['https://docs.google.com/spreadsheets/d/1sDoWk_pzRLixkHYsSiJ5O4CLM95XdmQstLfEqGOjeis/edit?usp=sharing#gid=27370981', 'Try it in Google Sheets']] }
      ]
    },
    creative: {
      eyebrow: 'SELECTED WORK · DESIGN, CONTENT & VIDEO',
      title: 'Creative <em>collection.</em>',
      archive: 'creatives.html',
      tabs: [['all', 'All'], ['ads', 'Ad creatives'], ['video', 'Social & video']],
      disclosure: 'Design and video editing samples from a few different clients over the years, shown for the craft rather than to claim a measured result. Videos load only when you open them.',
      items: [
        { id: 'palm-mold', tab: 'ads', colour: '#56532d', type: 'AD CREATIVE', title: 'Water damage awareness', meta: ['Palm Build', 'Static ad'], papers: [IMG('img/work/ad-palm-mold.webp')], image: 'img/work/ad-palm-mold.webp', alt: 'Water damage awareness ad for Palm Build', heading: 'Water damage awareness ad', eyebrow: 'AD CREATIVE · PALM BUILD' },
        { id: 'fsp-water', tab: 'ads', colour: '#333820', type: 'AD CREATIVE', title: 'Water damage ad', meta: ['Full Service Pros', 'Static ad'], papers: [IMG('img/work/ad-fsp-waterdamage.webp')], image: 'img/work/ad-fsp-waterdamage.webp', alt: 'Water damage ad for Full Service Pros', heading: 'Water damage ad', eyebrow: 'AD CREATIVE · FULL SERVICE PROS' },
        { id: 'fsp-kitchen', tab: 'ads', colour: '#c9a24a', light: true, type: 'AD CREATIVE', title: 'Kitchen remodel showcase', meta: ['Full Service Pros', 'Static ad'], papers: [IMG('img/work/ad-fsp-kitchen.webp')], image: 'img/work/ad-fsp-kitchen.webp', alt: 'Kitchen remodel showcase for Full Service Pros', heading: 'Kitchen remodel showcase', eyebrow: 'AD CREATIVE · FULL SERVICE PROS' },
        { id: 'hexis-final', tab: 'ads', colour: '#6d6a3c', type: 'AD CREATIVE', title: 'Final expense insurance', meta: ['Hexis Legacy Group', 'Static ad'], papers: [IMG('img/work/ad-hexis-finalexpense.webp')], image: 'img/work/ad-hexis-finalexpense.webp', alt: 'Final expense insurance ad for Hexis Legacy Group', heading: 'Final expense insurance ad', eyebrow: 'AD CREATIVE · HEXIS LEGACY GROUP' },
        { id: 'hexis-family', tab: 'ads', colour: '#56532d', type: 'AD CREATIVE', title: 'Family life insurance', meta: ['Hexis Legacy Group', 'Static ad'], papers: [IMG('img/work/ad-hexis-family.webp')], image: 'img/work/ad-hexis-family.webp', alt: 'Family life insurance ad for Hexis Legacy Group', heading: 'Family life insurance ad', eyebrow: 'AD CREATIVE · HEXIS LEGACY GROUP' },
        { id: 'fb-page', tab: 'video', colour: '#333820', type: 'VIDEO EDIT', title: 'Facebook page management', meta: ['Sphere Rocket Jobs', 'Video'], papers: [IMG('img/work/poster-fb-page.webp')], video: 'video/fb-page.mp4', poster: 'img/work/poster-fb-page.webp', heading: 'Facebook page management', eyebrow: 'SOCIAL & VIDEO · SPHERE ROCKET JOBS' },
        { id: 'ig-feed', tab: 'video', colour: '#c9a24a', light: true, type: 'VIDEO EDIT', title: 'Instagram feed post', meta: ['Feed design', 'Video'], papers: [IMG('img/work/poster-ig-feed.webp')], video: 'video/ig-feed.mp4', poster: 'img/work/poster-ig-feed.webp', heading: 'Instagram feed post design', eyebrow: 'SOCIAL & VIDEO' },
        { id: 'instastory', tab: 'video', colour: '#56532d', type: 'VIDEO EDIT', title: 'Story ad, Red Friday', meta: ['Puff', 'Instagram story'], papers: [IMG('img/work/poster-instastory.webp')], video: 'video/instastory.mp4', poster: 'img/work/poster-instastory.webp', heading: 'Instagram story ad, Red Friday', eyebrow: 'SOCIAL & VIDEO · PUFF' },
        { id: 'linkedin-page', tab: 'video', colour: '#6d6a3c', type: 'DESIGN', title: 'LinkedIn profile banner', meta: ['Personal', 'Video'], papers: [IMG('img/work/poster-linkedin-page.webp')], video: 'video/linkedin-page.mp4', poster: 'img/work/poster-linkedin-page.webp', heading: 'LinkedIn profile banner design', eyebrow: 'SOCIAL & VIDEO · PERSONAL' }
      ]
    }
  };

  /* ---------- collection dialog ---------- */
  var collDlg = $('.collection-dialog');
  var projDlg = $('.project-dialog');
  if (!collDlg || !projDlg || typeof collDlg.showModal !== 'function') {
    var fb = $('.collection-fallback'); if (fb) fb.style.display = 'block';
    return;
  }
  var tabsEl = $('.collection-tabs', collDlg), gridEl = $('.folder-grid', collDlg);
  var state = { key: null, tab: { systems: 'all', creative: 'all' }, opener: null, scrollY: 0, folder: null };

  function folderHTML(item, n, i) {
    var papers = item.papers.slice(0, 3).map(function (p, k) {
      return '<span class="fd-paper p' + (k + 1) + '">' + (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy" decoding="async">' : '<b>' + esc(p.text) + '</b>') + '</span>';
    });
    while (papers.length < 3) papers.push('<span class="fd-paper p' + (papers.length + 1) + '"></span>');
    return '<div class="fd" style="--d:' + i + '">' +
      '<button type="button" class="fd-button" data-item="' + esc(item.id) + '" aria-label="Open ' + esc(item.title) + '">' +
      '<span class="fd-box" style="--fc:' + item.colour + ';--fc2:' + item.colour + 'cc" aria-hidden="true"><span class="fd-back"></span>' + papers.join('') +
      '<span class="fd-front' + (item.light ? ' light' : '') + '"><span class="fd-clasp"></span><span class="fd-num">' + (n < 10 ? '0' : '') + n + '</span>' +
      '<span class="fd-type">' + esc(item.type) + '</span><span class="fd-title">' + esc(item.title) + '</span><span class="fd-open">↗</span></span></span>' +
      '<span class="fd-meta">' + item.meta.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') + '</span></button></div>';
  }

  function renderCollection() {
    var c = COLLECTIONS[state.key], active = state.tab[state.key];
    tabsEl.innerHTML = c.tabs.map(function (t) {
      var sel = t[0] === active;
      return '<button type="button" role="tab" data-tab="' + t[0] + '" aria-selected="' + sel + '" tabindex="' + (sel ? 0 : -1) + '">' + esc(t[1]) + '</button>';
    }).join('');
    var list = c.items.filter(function (it) { return active === 'all' || it.tab === active; });
    gridEl.innerHTML = list.map(function (it, i) { return folderHTML(it, c.items.indexOf(it) + 1, i); }).join('');
  }

  function openCollection(key, opener, restoring) {
    var c = COLLECTIONS[key]; if (!c) return;
    state.key = key; state.opener = opener; state.scrollY = window.scrollY;
    pushStep('coll', restoring);
    $('#collection-eyebrow').textContent = c.eyebrow;
    $('#collection-title').innerHTML = c.title;
    $('.collection-header a', collDlg).setAttribute('href', c.archive);
    $('.collection-disclosure', collDlg).textContent = c.disclosure;
    renderCollection();
    doc.classList.add('dialog-open');
    collDlg.classList.remove('closing');
    collDlg.showModal();
    placeCursor();
    collDlg.scrollTop = 0;
    var first = $('[data-close-collection]', collDlg); if (first) first.focus();
  }

  function finishCollectionClose() {
    collDlg.classList.remove('closing');
    if (collDlg.open) collDlg.close();
    placeCursor();
    doc.classList.remove('dialog-open');
    window.scrollTo({ top: state.scrollY, left: 0, behavior: 'instant' });
    if (state.opener) state.opener.focus({ preventScroll: true });
  }
  function closeCollection() {
    if (!collDlg.open || collDlg.classList.contains('closing')) return;
    if (reduce) { finishCollectionClose(); return; }
    collDlg.classList.add('closing');
    var done = false;
    var fin = function () { if (done) return; done = true; finishCollectionClose(); };
    collDlg.addEventListener('animationend', fin, { once: true });
    setTimeout(fin, 500);
  }

  $$('[data-collection]').forEach(function (b) {
    b.addEventListener('click', function () { openCollection(b.getAttribute('data-collection'), b); });
  });
  $('[data-close-collection]', collDlg).addEventListener('click', function () { requestClose('coll'); });
  collDlg.addEventListener('cancel', function (e) { e.preventDefault(); if (!projDlg.open) requestClose('coll'); });

  tabsEl.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab]'); if (!t) return;
    state.tab[state.key] = t.getAttribute('data-tab');
    renderCollection();
    var now = $('[data-tab="' + state.tab[state.key] + '"]', tabsEl); if (now) now.focus();
  });
  tabsEl.addEventListener('keydown', function (e) {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return;
    var tabs = $$('[role=tab]', tabsEl), i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[n].click();
  });

  function placeCursor() {
    if (!cursor) return;
    var host = projDlg.open ? projDlg : collDlg.open ? collDlg : document.body;
    if (cursor.parentNode !== host) host.appendChild(cursor);
  }

  /* ---------- project sheet ---------- */
  var sheetContent = $('.sheet-content', projDlg);
  function sheetHTML(item) {
    var media = '';
    if (item.video) {
      media = '<figure><video controls playsinline preload="none" poster="' + esc(item.poster) + '"><source src="' + esc(item.video) + '" type="video/mp4"></video><figcaption>' + esc(item.heading) + '</figcaption></figure>';
    } else if (item.image) {
      media = '<figure><img src="' + esc(item.image) + '" alt="' + esc(item.alt) + '" decoding="async"><figcaption>' + esc(item.alt) + '</figcaption></figure>';
    } else if (item.media) {
      media = item.media.map(function (m) { return '<figure><img src="' + esc(m[0]) + '" alt="' + esc(m[1]) + '" loading="lazy" decoding="async"><figcaption>' + esc(m[1]) + '</figcaption></figure>'; }).join('');
    } else {
      media = '<div class="sheet-art" style="--fc:' + item.colour + '" aria-hidden="true"><span>ar</span><strong>' + esc(item.heading) + '</strong></div>';
    }
    var creative = !!(item.video || item.image);
    var copy = creative
      ? '<p>' + (item.video ? 'A short video edit from my creative portfolio. Press play to watch.' : 'A static ad creative from my design portfolio.') + '</p><p class="sheet-note">Shown for the design and editing craft, not to claim a measured result.</p><div class="sheet-links"><a class="underlink" href="creatives.html">See the full creative page</a></div>'
      : '<p>' + esc(item.summary) + '</p><ul>' + item.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul><div class="sheet-links">' +
        item.links.map(function (l, i) { return '<a class="' + (i ? 'underlink' : 'pill-button') + '" href="' + esc(l[0]) + '"' + (/\.pdf$|^https?:/.test(l[0]) ? ' target="_blank" rel="noopener"' : '') + '>' + (i ? esc(l[1]) : '<span>' + esc(l[1]) + '</span><span aria-hidden="true">LET’S GO →</span>') + '</a>'; }).join('') + '</div>';
    return '<div class="sheet-grid"><div class="sheet-copy"><p class="eyebrow">' + esc(item.eyebrow) + '</p><h3>' + esc(item.heading) + '</h3>' + copy + '</div><div class="sheet-media">' + media + '</div></div>';
  }
  function openProject(id, opener) {
    var item = COLLECTIONS[state.key].items.filter(function (it) { return it.id === id; })[0]; if (!item) return;
    state.folder = opener;
    pushStep('proj');
    $('#sheet-title').textContent = item.title;
    sheetContent.innerHTML = sheetHTML(item);
    sheetContent.scrollTop = 0;
    projDlg.showModal();
    placeCursor();
    requestAnimationFrame(function () { requestAnimationFrame(function () { projDlg.classList.add('show'); }); });
    $('.round-close', projDlg).focus();
  }
  function closeProject() {
    if (!projDlg.open) return;
    $$('video', projDlg).forEach(function (v) { v.pause(); });
    projDlg.classList.remove('show');
    var done = false;
    var fin = function () {
      if (done) return; done = true;
      projDlg.close();
      placeCursor();
      sheetContent.innerHTML = '';
      if (state.folder && document.body.contains(state.folder)) state.folder.focus({ preventScroll: true });
    };
    if (reduce) { fin(); return; }
    projDlg.addEventListener('transitionend', function te(e) { if (e.target === projDlg) { projDlg.removeEventListener('transitionend', te); fin(); } });
    setTimeout(fin, 800);
  }
  gridEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-item]'); if (b) openProject(b.getAttribute('data-item'), b);
  });
  $$('[data-close-project]', projDlg).forEach(function (b) { b.addEventListener('click', function () { requestClose('proj'); }); });
  projDlg.addEventListener('cancel', function (e) { e.preventDefault(); requestClose('proj'); });
  projDlg.addEventListener('click', function (e) {
    if (e.target !== projDlg) return;
    var r = projDlg.getBoundingClientRect();
    if (e.clientY < r.top) requestClose('proj');
  });

  /* ---------- Back button closes the open sheet or collection ---------- */
  function collDlgRef() { return collDlg; }
  function pushStep(which, replace) {
    try { var st = { arDlg: which }; if (replace) history.replaceState(st, ''); else history.pushState(st, ''); } catch (e) {}
  }
  function requestClose(which) {
    if (history.state && history.state.arDlg === which) history.back();
    else if (which === 'proj') closeProject(); else closeCollection();
  }
  window.addEventListener('popstate', function (e) {
    var lvl = e.state && e.state.arDlg === 'proj' ? 2 : e.state && e.state.arDlg === 'coll' ? 1 : 0;
    var open = projDlg.open ? 2 : collDlg.open ? 1 : 0;
    if (lvl < open) { if (projDlg.open && lvl < 2) closeProject(); if (collDlg.open && lvl < 1) closeCollection(); }
    else if (lvl > 0) history.back(); /* a leftover step from before a reload: skip it */
  });

  /* ---------- scroll memory: fresh visit or reload starts at the top, Back returns to the same spot ---------- */
  var MEM = 'ar-scroll-memory';
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  function jumpNow(y) {
    var old = doc.style.scrollBehavior; doc.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    doc.style.scrollBehavior = old;
  }
  /* the browser can reset the position once the page finishes loading, so apply it again then,
     unless the visitor has already started scrolling themselves */
  function jump(y) {
    jumpNow(y);
    if (document.readyState === 'complete') return;
    var moved = false;
    var mark = function () { moved = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(function (t) { window.addEventListener(t, mark, { once: true, passive: true }); });
    window.addEventListener('load', function () {
      if (moved) return;
      jumpNow(y);
      setTimeout(function () { if (!moved) jumpNow(y); }, 80);
    }, { once: true });
  }
  function remember() {
    try {
      sessionStorage.setItem(MEM, JSON.stringify({
        y: (collDlgRef() && collDlgRef().open) ? state.scrollY : window.scrollY,
        coll: (collDlgRef() && collDlgRef().open) ? state.key : null,
        tab: state.tab, collY: collDlgRef() ? collDlgRef().scrollTop : 0,
        at: Date.now(), page: location.pathname
      }));
    } catch (e) {}
  }
  /* note when the visitor follows a link to another page of the site, so Back can bring them home */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    var u; try { u = new URL(a.href, location.href); } catch (er) { return; }
    if (u.origin === location.origin && u.pathname === location.pathname && u.hash) return;
    remember();
    try { sessionStorage.setItem(MEM + '-left', String(Date.now())); } catch (er) {}
  }, true);
  function navType() {
    var n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    return n ? n.type : (performance.navigation && performance.navigation.type === 2 ? 'back_forward' : 'navigate');
  }
  function cameBack() {
    var left = 0; try { left = +sessionStorage.getItem(MEM + '-left') || 0; } catch (e) {}
    return left && Date.now() - left < 60 * 60 * 1000;
  }
  function restoreOrTop(type) {
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem(MEM) || 'null'); } catch (e) {}
    var back = cameBack();
    try { sessionStorage.removeItem(MEM + '-left'); } catch (e) {}
    if (type === 'back_forward' && saved && saved.page === location.pathname && back) {
      if (saved.tab) state.tab = saved.tab;
      jump(saved.y);
      if (saved.coll && COLLECTIONS[saved.coll]) {
        var opener = $('[data-collection="' + saved.coll + '"]');
        openCollection(saved.coll, opener, true);
        state.scrollY = saved.y;
        collDlg.scrollTop = saved.collY || 0;
      }
      return;
    }
    if (location.hash && type !== 'reload') return; /* a link to a section still lands on that section */
    jump(0);
  }
  /* page kept in memory by the browser (bfcache) */
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    if (cameBack()) { try { sessionStorage.removeItem(MEM + '-left'); } catch (er) {} return; } /* already where they left it */
    jump(0);
  });
  /* phone app closed and reopened much later: start again from the top */
  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { hiddenAt = Date.now(); remember(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 30 * 60 * 1000 && !collDlg.open && !projDlg.open) jump(0);
  });
  window.addEventListener('pagehide', remember);
  if (history.state && history.state.arDlg) { try { history.replaceState(null, ''); } catch (e) {} }
  restoreOrTop(navType());
})();
