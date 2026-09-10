/* Animate UI effects, rebuilt for this site.
 *
 * Wayne asked for two Animate UI components: the avatar-group hover tooltip and
 * SlidingNumber. Both are React components that need Tailwind, motion/react and
 * a bundler. This site is static HTML with four vanilla JS files and no build
 * step, so `shadcn add` has nothing to install into. These are the same two
 * effects written against what the site actually is.
 *
 * 1. TOOLTIP  - scales up from its trigger on hover or keyboard focus, with the
 *               little arrow, exactly like AvatarGroupTooltip. Applied only to
 *               icon-only controls, where a label genuinely earns its place:
 *               the social buttons and the slide dots. NOT to the text buttons,
 *               which already say what they do - an animation with no purpose on
 *               a frequently-hit element is a defect, not a feature.
 *
 * 2. SLIDING NUMBER - odometer digits that roll into place, for the stat
 *               figures. Fires once when the stat first arrives, which is the
 *               "rare moment, spend the delight budget" case.
 *
 * Both are gated behind `@media (hover: hover)` in CSS for the tooltip, and both
 * no-op under prefers-reduced-motion.
 */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ *
   * 1. Tooltip
   * ------------------------------------------------------------------ */

  // One shared element, moved and re-labelled. Twelve dots plus four social
  // buttons would otherwise mean sixteen permanent nodes for something only one
  // of them shows at a time.
  var tip = null;
  // The single source of truth for which trigger the tooltip belongs to. Both
  // the ghost and the missed pop-ups came from deferred work (a mousemove rAF
  // and a hide timeout) acting without knowing this.
  var activeTrigger = null;
  var hideTimer = 0;

  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'ui-tip';
    tip.setAttribute('role', 'tooltip');
    tip.hidden = true;
    tip.innerHTML = '<span class="ui-tip-text"></span><span class="ui-tip-arrow"></span>';
    document.body.appendChild(tip);
    return tip;
  }

  // Above this width, centring on the trigger is wrong - the tooltip lands in
  // the middle of a big card and covers whatever is above it. Track the pointer
  // instead, which is what tooltips on large surfaces do.
  var WIDE = 200;

  function showTip(trigger, text, pointerX) {
    if (!text) return;
    // Claim it, and cancel any hide left over from the trigger we just left -
    // otherwise that timer lands mid-show and the tooltip never appears.
    activeTrigger = trigger;
    window.clearTimeout(hideTimer);
    var t = ensureTip();
    t.querySelector('.ui-tip-text').textContent = text;
    t.hidden = false;
    t.classList.remove('is-in');

    // Measure after the text is in, or the width is from the previous label.
    var r = trigger.getBoundingClientRect();
    // offsetWidth/Height, not getBoundingClientRect: the tooltip carries a
    // scale transform, and a rect is the SCALED box. Measuring it while the
    // element sits at scale(.92) - or worse, mid-transition from a previous
    // trigger - gives a width that is wrong by a few percent and mis-centres it.
    var tr = { width: t.offsetWidth, height: t.offsetHeight };

    // Above the trigger by default; below if there is no room up there.
    var above = r.top > tr.height + 12;
    // Anchor: the pointer on a wide target, the trigger's centre on a small one.
    var anchorX = (r.width > WIDE && typeof pointerX === 'number')
      ? pointerX
      : r.left + r.width / 2;
    var left = anchorX - tr.width / 2;
    // Keep it on screen without letting the arrow drift off the trigger.
    left = Math.max(8, Math.min(left, window.innerWidth - tr.width - 8));

    t.style.left = Math.round(left) + 'px';
    t.style.top = Math.round(above ? r.top - tr.height - 10 : r.bottom + 10) + 'px';
    t.classList.toggle('is-below', !above);

    // The arrow points at the trigger's centre, not the tooltip's, so a
    // clamped tooltip still visibly belongs to the thing that opened it.
    var arrowX = anchorX - left;
    t.style.setProperty('--arrow-x', Math.round(arrowX) + 'px');

    // Scale from the trigger, per the same rule popovers follow: it must look
    // like it came out of the element, not out of the middle of the page.
    t.style.setProperty('--origin-x', Math.round(arrowX) + 'px');

    // Separate frame, or the browser coalesces "placed" and "shown" into one
    // recalculation and the transition never runs.
    requestAnimationFrame(function () { t.classList.add('is-in'); });
  }

  function hideTip(trigger) {
    // Moving from card A to card B fires B's mouseenter BEFORE A's mouseleave.
    // A no longer owns the tooltip at that point, so its leave must not tear
    // down what B just opened.
    if (trigger && trigger !== activeTrigger) return;
    activeTrigger = null;
    if (!tip) return;
    tip.classList.remove('is-in');
    // Kept in the DOM until the transition finishes so it fades rather than
    // vanishing mid-animation. Keyed on ownership, not on the class, because
    // the class is exactly what a stray rAF puts back.
    window.clearTimeout(hideTimer);
    var t = tip;
    hideTimer = window.setTimeout(function () {
      if (!activeTrigger) t.hidden = true;
    }, reduced ? 0 : 180);
  }

  function labelFor(el) {
    // `title` is the obvious source, but it also triggers the browser's own
    // slow native tooltip on top of this one, so it is moved to data-tip.
    var t = el.getAttribute('title');
    if (t) {
      el.setAttribute('data-tip', t);
      el.removeAttribute('title');
    }
    return el.getAttribute('data-tip') ||
           el.getAttribute('aria-label') ||
           (el.dataset.label || '');
  }

  // Only the cards that actually go somewhere. The projects without a detail
  // page are <div>, not <a>, so the selector excludes them - a card promising
  // "click to view" that does nothing is worse than a card with no tooltip.
  function labelProjectCards() {
    var cards = document.querySelectorAll('a.work-card, a.work-mini');
    [].forEach.call(cards, function (c) {
      if (!c.getAttribute('data-tip')) c.setAttribute('data-tip', 'Click to view');
      c.classList.add('is-clickable-card');
    });
  }

  function wireTooltips() {
    var targets = [].slice.call(document.querySelectorAll(
      '.social-btn, .slide-dots .dot, [data-tip]'
    ));
    targets.forEach(function (el) {
      var text = labelFor(el);
      if (!text) return;
      el.addEventListener('mouseenter', function (e) { showTip(el, text, e.clientX); });
      el.addEventListener('mouseleave', function () { hideTip(el); });
      // Only wide targets need to track - on a dot it would be pointless work.
      if (el.getBoundingClientRect().width > WIDE) {
        var pending = false, lastX = 0;
        el.addEventListener('mousemove', function (e) {
          // If we no longer own the tooltip the pointer has already left. This
          // guard is what stops the queued frame below from resurrecting it.
          if (activeTrigger !== el) { pending = false; return; }
          lastX = e.clientX;
          if (pending) return;
          pending = true;
          // One reposition per frame, not one per event.
          requestAnimationFrame(function () {
            pending = false;
            if (activeTrigger === el) showTip(el, text, lastX);
          });
        });
      }
      // Keyboard parity: a tooltip only reachable by mouse is not a tooltip.
      el.addEventListener('focus', function () { showTip(el, text); });
      el.addEventListener('blur', hideTip);
    });
    // A tooltip anchored to a moving dot must not linger over the new slide.
    window.addEventListener('scroll', function () { hideTip(); }, { passive: true });
    // A slide change moves the card out from under a stationary pointer, and
    // mouseleave does not always fire for that. The wheel is what starts it.
    window.addEventListener('wheel', function () { hideTip(); }, { passive: true });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideTip();
    });
    // Last resort: if the pointer is over something that is not the owning
    // trigger, there should be no tooltip. Catches any leave event that never
    // arrived, which is what left a ghost stranded on screen.
    document.addEventListener('mouseover', function (e) {
      if (!activeTrigger) return;
      if (e.target === activeTrigger || activeTrigger.contains(e.target)) return;
      hideTip();
    }, true);
  }

  /* ------------------------------------------------------------------ *
   * 2. Sliding number
   * ------------------------------------------------------------------ */

  // Splits "2,500+" into per-character columns. Digits roll; separators and
  // suffixes are static, so the comma and the plus do not spin.
  function buildSlider(el) {
    var raw = (el.textContent || '').trim();
    if (!raw || el.dataset.slid === '1') return;
    el.dataset.slid = '1';
    el.setAttribute('aria-label', raw);   // one clean string for a screen reader

    var frag = document.createDocumentFragment();
    var digitIndex = 0;

    raw.split('').forEach(function (ch) {
      var span = document.createElement('span');
      if (/[0-9]/.test(ch)) {
        span.className = 'sn-digit';
        // A column 0-9 that starts scrolled to the top and settles on the
        // target digit. translateY in % of the column, so it needs no
        // hardcoded pixel maths and survives any font size.
        var col = document.createElement('span');
        col.className = 'sn-col';
        for (var d = 0; d <= 9; d++) {
          var s = document.createElement('span');
          s.className = 'sn-num';
          s.textContent = String(d);
          col.appendChild(s);
        }
        var target = parseInt(ch, 10);
        col.style.setProperty('--target', target);
        col.style.setProperty('--delay', (digitIndex * 55) + 'ms');
        span.appendChild(col);
        span.setAttribute('aria-hidden', 'true');
        digitIndex++;
      } else {
        span.className = 'sn-fixed';
        span.textContent = ch;
        span.setAttribute('aria-hidden', 'true');
      }
      frag.appendChild(span);
    });

    el.textContent = '';
    el.appendChild(frag);
    el.classList.add('sn');
  }

  function wireSlidingNumbers() {
    var nums = [].slice.call(document.querySelectorAll('.stat b, .hook-stats b, [data-sliding-number]'));
    if (!nums.length) return;

    nums.forEach(buildSlider);

    if (reduced) {
      // Land on the value with no roll.
      nums.forEach(function (n) { n.classList.add('sn-done'); });
      return;
    }

    // Roll when the number first becomes visible. On the deck the slides are
    // absolutely stacked and IntersectionObserver never fires for them, so the
    // deck's own current-slide change is the trigger there.
    var stage = document.getElementById('deck-stage');
    if (stage) {
      // Which slide we last rolled. Without this the observer fires on its OWN
      // writes - rollSlide sets `sn-done` on elements inside the very subtree
      // being watched - and loops forever. That locked the renderer solid.
      var lastRolled = null;
      var mo = null;

      var rollSlide = function () {
        var cur = stage.querySelector('.slide.current:not(.exiting-away)') ||
                  stage.querySelector('.slide.current');
        if (!cur || cur === lastRolled) return;
        lastRolled = cur;
        var targets = cur.querySelectorAll('.sn');
        if (!targets.length) return;
        // Belt and braces: also deaf to its own writes while it makes them.
        if (mo) mo.disconnect();
        targets.forEach(function (n) {
          n.classList.remove('sn-done');
          void n.offsetHeight;   // reflow, so a re-visit rolls again
          n.classList.add('sn-done');
        });
        if (mo) {
          mo.observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });
        }
      };

      mo = new MutationObserver(rollSlide);
      mo.observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });
      rollSlide();
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('sn-done');
          io.unobserve(e.target);
        });
      }, { threshold: 0.4 });
      nums.forEach(function (n) {
        if (!n.closest('#deck-stage')) io.observe(n);
      });
    } else {
      nums.forEach(function (n) { n.classList.add('sn-done'); });
    }
  }

  /* ------------------------------------------------------------------ */

  function init() {
    // Before wireTooltips, which collects [data-tip] at that moment.
    labelProjectCards();
    wireTooltips();
    wireSlidingNumbers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
