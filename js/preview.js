/* Local design preview. Content is rendered in HTML; no data API is needed. */
(() => {
  'use strict';
  const filters = [...document.querySelectorAll('[data-filter]')];
  const projects = [...document.querySelectorAll('.project-card')];
  const count = document.getElementById('work-count');
  filters.forEach(button => button.addEventListener('click', () => {
    const kind = button.dataset.filter;
    filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
    let visible = 0;
    projects.forEach(project => {
      project.hidden = kind !== 'all' && project.dataset.kind !== kind;
      if (!project.hidden) visible++;
    });
    count.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'}`;
  }));

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const panels = [...document.querySelectorAll('[role="tabpanel"]')];
  function selectTab(tab, focus) {
    tabs.forEach(item => {
      item.setAttribute('aria-selected', String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    });
    panels.forEach(panel => { panel.hidden = panel.id !== tab.getAttribute('aria-controls'); });
    if (focus) tab.focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab, false));
    tab.addEventListener('keydown', event => {
      const keys = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else next = (index + (['ArrowDown','ArrowRight'].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
      selectTab(tabs[next], true);
    });
  });

  const pass = document.getElementById('profile-pass');
  pass.addEventListener('click', () => {
    const flipped = pass.classList.toggle('is-flipped');
    pass.setAttribute('aria-pressed', String(flipped));
    pass.querySelector('.pass-front').setAttribute('aria-hidden', String(flipped));
    pass.querySelector('.pass-back').setAttribute('aria-hidden', String(!flipped));
    pass.setAttribute('aria-label', flipped ? 'Show Ahmad’s portrait' : 'Flip Ahmad’s profile card');
  });

  document.querySelectorAll('.image-frame img').forEach(img => {
    const frame = img.closest('.image-frame');
    const ready = () => { frame.classList.add('is-ready'); frame.removeAttribute('aria-busy'); };
    const failed = () => {
      frame.classList.add('is-error'); frame.removeAttribute('aria-busy'); img.hidden = true;
      const message = document.createElement('span'); message.className = 'image-error';
      message.textContent = 'Preview unavailable · open the project'; frame.appendChild(message);
    };
    frame.setAttribute('aria-busy', 'true');
    if (img.complete) img.naturalWidth ? ready() : failed();
    else { img.addEventListener('load', ready, {once:true}); img.addEventListener('error', failed, {once:true}); }
  });

  // Collect in this browser only; no external telemetry or visitor data is sent.
  window.portfolioVitals = {};
  if ('PerformanceObserver' in window) {
    ['largest-contentful-paint','layout-shift','event'].forEach(type => {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
      try {
        new PerformanceObserver(list => {
          list.getEntries().forEach(entry => {
            if (type === 'largest-contentful-paint') window.portfolioVitals.lcp = entry.startTime;
            if (type === 'layout-shift' && !entry.hadRecentInput) window.portfolioVitals.cls = (window.portfolioVitals.cls || 0) + entry.value;
            if (type === 'event' && entry.interactionId) window.portfolioVitals.maxObservedInteraction = Math.max(window.portfolioVitals.maxObservedInteraction || 0, entry.duration);
          });
        }).observe({type, buffered:true, ...(type === 'event' ? {durationThreshold:40} : {})});
      } catch (_) {}
    });
  }
})();
