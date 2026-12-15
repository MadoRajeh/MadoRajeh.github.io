(() => {
  'use strict';
  const root = document.querySelector('.scroll-opening');
  if (!root) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = root.querySelector('.scroll-stage');
  const cover = root.querySelector('.cover');
  const intro = root.querySelector('.introduction');
  const content = intro.querySelector('.intro-content');
  const portrait = root.querySelector('.character-float');
  const heading = cover.querySelector('h1');
  const circle = root.querySelector('.scroll-circle');
  const ink = document.createElement('div');
  ink.className = 'scroll-ink-wave'; ink.setAttribute('aria-hidden','true');
  const accent = document.createElement('div');
  accent.className = 'scroll-accent-wave'; accent.setAttribute('aria-hidden','true');
  circle.before(ink, accent);
  const details = [...cover.querySelectorAll('.cover-signature, .cover-note, .scroll-note')];
  const clamp = p => Math.max(0, Math.min(1, p));
  const phase = (p,a,b) => clamp((p-a)/(b-a));
  const smooth = p => p*p*(3-2*p);
  let start=0, distance=1, frame=0;
  const introWord=intro.querySelector('.pill-word');
  const wiggleWords=[introWord,...document.querySelectorAll('.closer .section-lead .pill-word, .contact .contact-content .pill-word')];
  const visibleWords=new Set();
  const wordObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting) visibleWords.add(entry.target);
      else visibleWords.delete(entry.target);
    });
    schedule();
  },{threshold:.3});
  wiggleWords.forEach(word=>wordObserver.observe(word));
  document.addEventListener('visibilitychange',schedule);
  // These wrappers have no padding, margin or transforms: section geometry stays original.
  const boundaries = [];
  const boundarySpecs = [
    { target: '#work', previous: 'var(--paper)', includeTools: true },
    { target: '#demos', previous: 'var(--ivory)' },
    { target: '#services', previous: 'var(--deep)' },
    { target: '#contact', previous: 'var(--paper)' }
  ];
  for (const spec of boundarySpecs) {
    const section = document.querySelector(spec.target);
    if (!section) continue;
    const shell = document.createElement('div');
    shell.className = 'scroll-boundary';
    shell.style.setProperty('--scroll-previous',spec.previous);
    const surface = document.createElement('div');
    surface.className = 'scroll-surface';
    const tools = spec.includeTools ? document.querySelector('.tool-strip') : null;
    const first = tools || section;
    first.before(shell); shell.append(surface);
    if (tools) surface.append(tools);
    surface.append(section);
    boundaries.push({shell,surface,top:0,progress:-1});
  }
  const media = [...document.querySelectorAll('.album-art, .report-scene, .atk-art')].map(el => {
    el.classList.add('scroll-media');
    return {el,top:0,done:false};
  });
  function measure() {
    root.classList.toggle('is-enhanced', !reduce.matches);
    start = root.getBoundingClientRect().top + scrollY;
    distance = Math.max(1, root.offsetHeight - stage.offsetHeight);
    boundaries.forEach(item => { item.top=item.shell.getBoundingClientRect().top+scrollY; });
    media.forEach(item => { item.top=item.el.getBoundingClientRect().top+scrollY; });
    schedule();
  }
  function render() {
    frame=0;
    if (reduce.matches) {
      [portrait,heading,intro,content,...details].forEach(el => { el.style.transform=''; el.style.opacity=''; });
      portrait.style.animationName='';
      intro.classList.remove('is-visible');
      intro.inert=false; cover.inert=false;
      boundaries.forEach(item => {item.surface.style.clipPath='';});
      media.forEach(item => {item.el.style.clipPath='';});
      wiggleWords.forEach(word=>word.classList.remove('pill-wiggle-active'));
      return;
    }
    const p = clamp((scrollY-start)/distance);
    const reveal = smooth(phase(p,.04,.7));
    const leave = smooth(phase(p,.18,.61));
    const arrive = smooth(phase(p,.54,.88));
    const inkReveal = smooth(phase(p,.015,.60));
    const accentReveal = smooth(phase(p,.045,.65));
    ink.style.clipPath = `ellipse(${inkReveal*145}% ${inkReveal*160}% at 50% 72%)`;
    accent.style.clipPath = `ellipse(${accentReveal*142}% ${accentReveal*157}% at 50% 72%)`;
    circle.style.clipPath = `ellipse(${reveal*140}% ${reveal*155}% at 50% 72%)`;
    portrait.style.animationName = p>0?'none':'';
    // This inner wrapper leaves the existing pointer interaction on its parent intact.
    portrait.style.transform = p>0 ? `translate3d(0,${-leave*25}px,0) scale(${1-leave*.12})` : '';
    portrait.style.opacity = 1-leave;
    heading.style.opacity = 1-smooth(phase(p,.06,.36));
    heading.style.transform = `translate(-50%,-50%) translateY(${-leave*55}px)`;
    details.forEach(el => { el.style.opacity=1-smooth(phase(p,.06,.32)); });
    intro.style.opacity=arrive;
    content.style.transform=`translate3d(0,${(1-arrive)*28}px,0)`;
    intro.classList.toggle('is-visible',p>=.53);
    wiggleWords.forEach(word=>word.classList.toggle('pill-wiggle-active',
      visibleWords.has(word) && !document.hidden && (word!==introWord || p>=.75)));
    intro.inert=p<.6; cover.inert=p>.5;
    const vh=innerHeight;
    const sy=scrollY;
    for (const item of boundaries) {
      const y=item.top-sy;
      if(y>vh*1.1 || y<-vh) continue;
      const entry=smooth(clamp((vh-y)/(vh*.88)));
      const bend=(1-entry)*Math.min(vh*.32,innerWidth*.45);
      // The rounded leading edge flattens before the section reaches reading position.
      item.surface.style.clipPath = bend<.5 ? 'none' : `inset(0 0 0 0 round 50% 50% 0 0 / ${bend.toFixed(2)}px ${bend.toFixed(2)}px 0 0)`;
    }
    for (const item of media) {
      if(item.done) continue;
      const y=item.top-sy;
      if(y>vh*1.1) continue;
      const entry=smooth(clamp((vh*.98-y)/(vh*.43)));
      if(entry>=1) { item.el.style.clipPath='';item.done=true;continue; }
      item.el.style.clipPath=`inset(0 0 ${((1-entry)*100).toFixed(2)}% 0)`;
    }
  }
  function schedule(){ if(!frame)frame=requestAnimationFrame(render); }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure,{passive:true});
  addEventListener('pageshow',measure);
  addEventListener('load',measure);
  document.querySelectorAll('img').forEach(image => {if(!image.complete)image.addEventListener('load',measure,{once:true});});
  reduce.addEventListener('change',measure);
  root.querySelector('.scroll-note').addEventListener('click', event => {
    if(reduce.matches)return;
    event.preventDefault();
    scrollTo({top:start+distance*.95,behavior:'smooth'});
  });
  document.fonts.ready.then(measure);
  measure();
})();
