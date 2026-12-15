/* Scroll maps directly to motion: no wheel interception, easing lag or dependency. */
(() => {
  'use strict';
  const opening = document.querySelector('.motion-opening');
  if (!opening) return;
  const stage = opening.querySelector('.motion-stage');
  const cover = opening.querySelector('.cover');
  const orbit = opening.querySelector('.motion-orbit');
  const character = opening.querySelector('.cover-character');
  const title = opening.querySelector('h1');
  const intro = opening.querySelector('.introduction');
  const copy = intro.querySelector('.intro-content');
  const exit = [...opening.querySelectorAll('.cover-signature, .cover-note, .scroll-note')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 700px)');
  const workEntry = document.querySelector('.work-entry');
  const workCurtain = workEntry.querySelector('.work-entry-curtain');
  const workHeading = workEntry.querySelector('h2');
  const workNotes = [...workEntry.querySelectorAll('p, .work-entry-caption')];
  const clamp = n => Math.min(1, Math.max(0, n));
  const range = (n, a, b) => clamp((n - a) / (b - a));
  const smooth = p => p * p * (3 - 2 * p);
  let frame = 0;
  let top = 0;
  let distance = 1;
  let width = innerWidth;
  let workTop = 0;
  let workDistance = 1;

  function measure() {
    top = opening.getBoundingClientRect().top + scrollY;
    distance = Math.max(1, opening.offsetHeight - stage.offsetHeight);
    width = document.documentElement.clientWidth;
    workTop = workEntry.getBoundingClientRect().top + scrollY;
    workDistance = Math.max(1, workEntry.offsetHeight - workEntry.querySelector('.work-entry-stage').offsetHeight);
    schedule();
  }

  function render() {
    frame = 0;
    if (reduce.matches) {
      [orbit, character, title, intro, copy, ...exit].forEach(el => { el.style.transform = ''; el.style.opacity = ''; });
      cover.inert = false;
      intro.inert = false;
      intro.classList.add('motion-active');
      document.body.classList.remove('motion-olive', 'motion-past-opening');
      document.querySelector('.hero-nav').inert = false;
      [workCurtain, workHeading, ...workNotes].forEach(el => { el.style.transform = ''; el.style.opacity = ''; el.style.clipPath = ''; });
      return;
    }
    const p = clamp((scrollY - top) / distance);
    const reveal = smooth(range(p, .02, .55));
    const shift = smooth(range(p, .30, .78));
    const arrive = smooth(range(p, .53, .85));
    orbit.style.transform = `scale(${(.12 + reveal * 2.65).toFixed(4)})`;
    title.style.opacity = (1 - smooth(range(p, .05, .42))).toFixed(3);
    title.style.transform = `translate(-50%, -50%) translateY(${-65 * shift}px) scale(${1 + reveal * .09})`;
    exit.forEach(el => { el.style.opacity = (1 - smooth(range(p, .08, .38))).toFixed(3); });
    character.style.transform = mobile.matches
      ? `translate3d(0, ${shift * 60}px, 0) scale(${1 - shift * .08})`
      : `translate3d(${-width * .245 * shift}px, ${-18 * shift}px, 0) scale(${1 - shift * .12})`;
    character.style.opacity = mobile.matches ? (1 - smooth(range(p, .38, .64))).toFixed(3) : '1';
    intro.style.opacity = arrive.toFixed(3);
    copy.style.transform = `translate3d(0, ${(1 - arrive) * 36}px, 0)`;
    // Prevent tabbing into either an invisible opening link or the hidden intro.
    intro.inert = p < .55;
    cover.inert = p > .4;
    intro.classList.toggle('motion-active', p >= .53);
    document.body.classList.toggle('motion-olive', p > .42);
    const past = scrollY > top + distance + stage.offsetHeight * .55;
    document.body.classList.toggle('motion-past-opening', past);
    document.querySelector('.hero-nav').inert = past;
    const workProgress = clamp((scrollY - workTop) / workDistance);
    const openWork = smooth(range(workProgress, 0, .8));
    workCurtain.style.clipPath = `circle(${(openWork * 145).toFixed(3)}% at 50% 65%)`;
    workHeading.style.transform = `translate3d(0, ${(1 - openWork) * 65}px, 0) scale(${1.35 - openWork * .35})`;
    workHeading.style.opacity = (.28 + openWork * .72).toFixed(3);
    workNotes.forEach(el => { el.style.opacity = smooth(range(workProgress, .28, .75)).toFixed(3); });
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(render); }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', measure, { passive: true });
  addEventListener('pageshow', measure);
  reduce.addEventListener('change', measure);
  mobile.addEventListener('change', measure);
  // Arrow/anchor navigation skips to the readable phase of the pinned intro.
  opening.querySelector('.scroll-note').addEventListener('click', event => {
    if (reduce.matches) return;
    event.preventDefault();
    scrollTo({ top: top + distance * .93, behavior: 'smooth' });
  });
  measure();
})();
