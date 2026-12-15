/* A reading guide, not a scroll controller. Native anchors work without JavaScript. */
(() => {
  'use strict';
  const section = document.querySelector('.work-stories');
  if (!section) return;
  const links = [...section.querySelectorAll('.stories-index a')];
  const chapters = [...section.querySelectorAll('.work-chapter')];
  if (!('IntersectionObserver' in window)) return;
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    });
    const current = chapters.find(chapter => visible.has(chapter));
    if (!current) return;
    links.forEach(link => {
      if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-15% 0px -45% 0px', threshold: 0 });
  chapters.forEach(chapter => observer.observe(chapter));
})();
