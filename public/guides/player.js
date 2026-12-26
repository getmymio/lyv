import {ease,guideFrame,shouldIntroduce,stepSeconds} from './timeline.js';
import {deskGuides} from './desk.js';
import {gameGuides} from './games.js';

const guides={...deskGuides,...gameGuides};
const memory=new Map();
function read(key){
  try{return localStorage.getItem(key)??memory.get(key);}
  catch{return memory.get(key);}
}
function write(key,value){
  memory.set(key,value);
  try{localStorage.setItem(key,value);}catch{/* Tab-only preferences still work. */}
}
const autoKey='lyv.guides.auto';
// Find the start of the worked example. Never invoke, submit, or focus an
// action button directly. A live shortcut must not arm a destructive action.
const starters={
  dashboard:'.readiness',schedule:'[data-editor=schedule]',cues:'[href^="/teleprompter"]',
  launchpad:'[data-pad-setup-message]',livedesk:'[data-live-mode]',guests:'[data-media-action=guest]',
  obs:'[data-obs-connect]',widgets:'[data-form=lowerThird]',audience:'[data-form=message]',
  chattools:'[data-bot-view=raffle]',games:'.gm-library',quiz:'[data-command*="quiz.example"], [data-form=quiz-start]',
  fishing:'[data-minutes]'
};
const icons={
  play:'<path d="m7 4 13 8-13 8Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  replay:'<path d="M4 10a8 8 0 1 1 .6 6M4 4v6h6"/>'
};
const icon=name=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const stamp=time=>'0:'+String(Math.floor(time)).padStart(2,'0');

// The demo stage is inert. It has no references to providers, session tokens,
// the operator's form values or the real buttons underneath the guide.
export function mountGuides(root,trigger){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML=`<div class="tour-picture" aria-hidden="true" inert>
    <div class="tour-film">
      <div class="tour-scene"></div>
      <svg class="tour-pointer" width="47" height="54" viewBox="0 0 47 54">
        <circle cx="3" cy="3" r="24" fill="none" stroke="#88ffda" stroke-width="3"/>
        <path d="M3 3 35 26 20 28 28 44 20 48 12 31 3 40Z" fill="#fafcff" stroke="#0c1821" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
    </div>
  </div>
  <div class="tour-lesson">
    <div class="tour-intro"><span class="tour-kicker">Quick guide</span><span class="tour-context"></span>
      <button type="button" class="tour-close" aria-label="Close guide" title="Close guide">${icon('close')}</button>
    </div>
    <h2 id="tour-title"></h2>
    <div class="tour-chapters" role="group" aria-label="Guide steps"></div>
    <p class="tour-copy" aria-live="polite" aria-atomic="true"></p>
    <div class="tour-transport">
      <button class="tour-play" type="button"></button>
      <input type="range" min="0" step=".1" value="0" aria-label="Guide position">
      <span class="tour-time"></span>
    </div>
    <div class="tour-foot">
      <label class="tour-pref"><input type="checkbox">Show guides on first visit</label>
      <button type="button" class="tour-locate">Go to controls ↓</button>
    </div>
  </div>`;
  const find=q=>root.querySelector(q);
  const picture=find('.tour-picture'), film=find('.tour-film'), scene=find('.tour-scene');
  const pointer=find('.tour-pointer'), ring=pointer.querySelector('circle');
  const play=find('.tour-play'), slider=find('[type=range]'), timer=find('.tour-time');
  const chapters=find('.tour-chapters'), copy=find('.tour-copy'), opt=find('[type=checkbox]');
  const locate=find('.tour-locate'),content=document.getElementById('content');
  locate.hidden=!content;
  let context,guide,step=-1,time=0,playing=false,visible=false,raf=0,lastTick,aim,typed=[],autoOpened=false;
  function resize(){
    const scale=picture.clientWidth/560;
    if(scale)film.style.transform='scale('+scale+')';
  }
  new ResizeObserver(resize).observe(picture);
  window.addEventListener('resize',()=>{if(!root.hidden)resize();});
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting&&entry.intersectionRatio>=.2;
    sync();
  },{threshold:[0,.2]}).observe(root);
  function frame(){
    const state=guideFrame(time,guide.steps.length,reduced.matches);
    const {t,result,press}=state;
    // Scrubbing to a chapter boundary should show the first frame immediately.
    const enter=playing?state.enter:1;
    if(step!==state.step){
      step=state.step;
      const part=guide.steps[step];
      scene.innerHTML=part.scene;
      copy.textContent=part.copy;
      [...chapters.children].forEach((el,i)=>{
        if(i===step)el.setAttribute('aria-current','step');
        else el.removeAttribute('aria-current');
      });
      typed=[...scene.querySelectorAll('[data-type]')].map(el=>[el,el.textContent]);
      const target=scene.querySelector('[data-aim]');
      pointer.style.display=target?'':'none';
      // Resolve the target once in the film's own coordinates. The stage
      // scales as a whole on phones and when the window is resized.
      if(target){
        let x=target.offsetWidth*(target.dataset.aim==='check' ? .03 : .66),y=target.offsetHeight*.56;
        for(let node=target;node&&node!==film;node=node.offsetParent){
          x+=node.offsetLeft;y+=node.offsetTop;
        }
        aim={x,y};
      }else aim=null;
    }
    for(const [key,value] of Object.entries({t,enter,press,result}))scene.style.setProperty('--'+key,value.toFixed(4));
    for(const [el,text] of typed){
      const next=text.slice(0,Math.round(ease(t,.04,.28)*text.length));
      if(next!==el.textContent)el.textContent=next;
    }
    if(aim){
      const u=1-ease(t,.105,.29),pulse=ease(t,.35,.495);
      const dx=(aim.x>280?-148:142)*u,dy=(aim.y>150?-75:86)*u;
      pointer.style.transform=`translate(${aim.x+dx-3}px,${aim.y+dy-3-14*Math.sin(Math.PI*u)}px) scale(${1-.15*(press-ease(t,.39,.45))})`;
      pointer.style.opacity=String(ease(t,.095,.15)-ease(t,.49,.59));
      ring.setAttribute('r',String(3+27*pulse));
      ring.setAttribute('opacity',String(press*(1-pulse)));
    }
    slider.value=state.time.toFixed(1);
    slider.style.setProperty('--played',state.time/Number(slider.max)*100+'%');
    const clock=stamp(state.time)+' / '+stamp(slider.max);
    if(timer.textContent!==clock){
      timer.textContent=clock;
      slider.setAttribute('aria-valuetext',clock+' · '+guide.steps[step].label);
    }
  }
  function tick(now){
    const previous=lastTick??now;
    lastTick=now;
    time=Math.min(Number(slider.max),time+Math.min(now-previous,120)/1000);
    frame();
    if(time>=Number(slider.max)){playing=false;sync();}
    else raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);
    lastTick=undefined;
    if(root.hidden)return;
    if(playing&&visible&&!document.hidden&&!document.querySelector('dialog[open]'))raf=requestAnimationFrame(tick);
    const action=playing?'pause':time>=Number(slider.max)?'replay':'play';
    if(play.dataset.action!==action){
      play.dataset.action=action;
      play.innerHTML=icon(action);
      const label=action[0].toUpperCase()+action.slice(1)+' guide';
      play.setAttribute('aria-label',label);
      play.title=label;
    }
  }
  function close(returnFocus=false){
    playing=false;
    root.hidden=true;
    sync();
    scene.replaceChildren();
    typed=[];
    trigger.setAttribute('aria-expanded','false');
    if(returnFocus)trigger.focus({preventScroll:true});
  }
  function open(automatic){
    autoOpened=automatic;
    write('lyv.guides.v1.'+context.id,'1');
    opt.checked=read(autoKey)!=='off';
    find('#tour-title').textContent=guide.title;
    const exampleMode=['obs','livedesk'].includes(context.id)?'Live':'Rehearsal';
    find('.tour-context').textContent=exampleMode+' example';
    chapters.replaceChildren();
    guide.steps.forEach(({label},index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.setAttribute('aria-label','Step '+(index+1)+'. '+label);
      button.onclick=()=>{
        // A paused chapter should open on the target, before the click.
        time=index*stepSeconds+(playing||reduced.matches?0:1.9);
        frame();
        sync();
      };
      chapters.append(button);
    });
    time=0;
    step=-1;
    slider.max=String(guide.steps.length*stepSeconds);
    playing=!reduced.matches;
    root.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    resize();
    frame();
    sync();
    if(!automatic){
      root.scrollIntoView({block:'start'});
      play.focus({preventScroll:true});
    }
  }
  play.onclick=()=>{
    if(time>=Number(slider.max)){time=0;frame();}
    playing=!playing;
    if(!playing)frame();
    sync();
  };
  slider.oninput=()=>{
    playing=false;
    time=Number(slider.value);
    frame();
    sync();
  };
  opt.onchange=()=>write(autoKey,opt.checked?'on':'off');
  locate.onclick=()=>{
    const anchor=content.querySelector(starters[context.id]||'.gm-practice,.gm-round');
    const candidate=anchor?.closest('.panel,.gm-library');
    const target=candidate?.getClientRects().length?candidate:content;
    close();
    if(target!==content)target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
    target.classList.add('tour-found');
    target.addEventListener('blur',()=>target.classList.remove('tour-found'),{once:true});
  };
  trigger.onclick=()=>open(false);
  find('.tour-close').onclick=()=>close(true);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true);}});
  reduced.addEventListener('change',()=>{if(!root.hidden){playing=false;frame();sync();}});
  document.addEventListener('visibilitychange',sync);
  const observer=new MutationObserver(sync);
  for(const dialog of document.querySelectorAll('dialog'))observer.observe(dialog,{attributes:true,attributeFilter:['open']});

  return (id,mode,active=false)=>{
    if(context?.id===id&&context.mode===mode){
      if(active&&autoOpened&&!root.hidden)close();
      return;
    }
    close();
    context={id,mode};
    guide=guides[id];
    trigger.hidden=!guide;
    if(!guide)return;
    const seen=read('lyv.guides.v1.'+id)==='1';
    if(shouldIntroduce({mode,seen,active,automatic:read(autoKey)!=='off'}))open(true);
  };
}
