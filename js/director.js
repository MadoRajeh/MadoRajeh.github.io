(() => {
  'use strict';
  const opening = document.querySelector('.folio-opening');
  const stage = opening.querySelector('.folio-stage');
  const hero = opening.querySelector('.folio-hero');
  const person = opening.querySelector('.folio-person');
  const arch = opening.querySelector('.folio-arch');
  const headline = opening.querySelector('h1');
  const iris = opening.querySelector('.folio-iris');
  const statement = opening.querySelector('.folio-statement');
  const statementTitle = statement.querySelector('h2');
  const showcase = opening.querySelector('.folio-showcase');
  const sheets = [...showcase.querySelectorAll('.folio-sheet')];
  const scope = showcase.querySelector('.folio-scope');
  const chapter = opening.querySelector('.folio-chapter-number');
  const chapterName = opening.querySelector('.folio-chapter-name');
  const line = opening.querySelector('.folio-chapter-line i');
  const nav = document.querySelector('.hero-nav');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width:700px)');
  const clamp = x => Math.min(1,Math.max(0,x));
  const range = (p,a,b) => clamp((p-a)/(b-a));
  const ease = p => p*p*(3-2*p);
  let start=0, distance=1, frame=0;
  function measure() {
    start=opening.getBoundingClientRect().top+scrollY;
    distance=Math.max(1,opening.offsetHeight-stage.offsetHeight);
    request();
  }
  function show(el,visible,opacity) {
    el.style.visibility=visible?'visible':'hidden';
    el.style.opacity=opacity;
    el.inert=!visible || opacity<.2;
  }
  function render() {
    frame=0;
    if(reduced.matches) {
      [hero,statement,showcase].forEach(el=>show(el,true,1));
      [hero,person,arch,headline,statementTitle,scope,...sheets].forEach(el=>el.style.transform='');
      document.body.classList.remove('folio-dark','folio-away'); nav.inert=false;
      return;
    }
    const p=clamp((scrollY-start)/distance);
    const exit=ease(range(p,.015,.27));
    const open=ease(range(p,.03,.33));
    const thinkIn=ease(range(p,.19,.34));
    const thinkOut=ease(range(p,.46,.62));
    const workIn=ease(range(p,.54,.77));
    iris.style.clipPath=`circle(${open*145}% at 75% 50%)`;
    show(hero,p<.31,1-exit);
    person.style.transform=`translate3d(${-exit*innerWidth*.13}px,${exit*70}px,0) scale(${1-exit*.18})`;
    arch.style.transform=`rotate(${9-exit*18}deg) scale(${1+exit*.6})`;
    headline.style.transform=`translate3d(0,${-exit*100}px,0)`;
    show(statement,p>.16&&p<.64,thinkIn*(1-thinkOut));
    statementTitle.style.transform=`translate3d(0,${(1-thinkIn)*60-thinkOut*80}px,0) scale(${1-thinkOut*.08})`;
    show(showcase,p>.53,workIn);
    const settle=ease(range(p,.62,.96));
    const positions=small.matches ? [[-25,-13],[0,0],[30,13]] : [[-70,-14],[0,-4],[80,13]];
    sheets.forEach((sheet,i)=>{
      const [x,rotation]=positions[i];
      const base=i===1 ? 160 : 250;
      sheet.style.transform=`translate3d(${x*(1-settle)}px,${(1-workIn)*base+(i===0?-12:i===2?14:0)*settle}px,0) rotate(${rotation*(1-settle*.65)}deg) rotateX(${(1-settle)*14}deg) scale(${.92+settle*.08})`;
    });
    scope.style.opacity=ease(range(p,.77,.94));
    scope.style.transform=`translateY(${(1-settle)*25}px)`;
    chapter.textContent=p<.22?'01':p<.58?'02':'03';
    chapterName.textContent=p<.22?'THE PERSON':p<.58?'THE THINKING':'THE WORK';
    opening.querySelector('.folio-chapter').style.opacity=p>.58?'0':'1';
    line.style.transform=`scaleY(${p})`;
    const away=scrollY>start+distance+stage.offsetHeight*.6;
    document.body.classList.toggle('folio-dark',p>.2);
    document.body.classList.toggle('folio-away',away);
    nav.inert=away;
  }
  function request(){if(!frame)frame=requestAnimationFrame(render);}
  addEventListener('scroll',request,{passive:true});
  addEventListener('resize',measure,{passive:true});
  addEventListener('pageshow',measure);
  reduced.addEventListener('change',measure);
  for(const [selector,progress] of [['.folio-discover',.37],['.folio-action',.86]]) {
    opening.querySelector(selector).addEventListener('click',event=>{
      if(reduced.matches)return;
      event.preventDefault();scrollTo({top:start+distance*progress,behavior:'smooth'});
    });
  }
  document.fonts.ready.then(measure);
  measure();
})();
