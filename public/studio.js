import {html,icon,navigation} from './ui.js';

// One registry drives the permanent rail, mobile drawer and keyboard finder.
const groups=[
  ['Show',['dashboard','schedule','cues','launchpad']],
  ['Production',['livedesk','guests','obs','widgets']],
  ['Community',['audience','chattools','games','quiz','fishing']]
];
const actions={
  dashboard:'Show setup, readiness and activity',
  schedule:'Sessions, destinations and recaps',
  cues:'Run a plan or open the teleprompter',
  launchpad:'Boards, phone pairing, imports and shortcuts',
  livedesk:'Channels, streaming accounts and moderation',
  guests:'Invite a guest or connect a camera',
  obs:'Connect OBS and control scenes',
  widgets:'OBS sources, counters, graphics, lower thirds, goals and timers',
  audience:'Review chat messages, polls and filters',
  chattools:'Bot commands, giveaways, timed posts, polls, quotes, loyalty and rewards',
  games:'Run a chat game and manage player passes',
  quiz:'Questions, teams and Trivioza',
  fishing:'Open the lake and run a round'
};
const tools=groups.flatMap(([group,keys])=>keys.map(key=>({
  key,group,name:navigation[key][0],path:navigation[key][1],detail:actions[key]
})));

export function findTools(query){
  const words=query.trim().toLowerCase().split(/\s+/);
  return tools.filter(item=>words.every(word=>
    [item.name,item.key,item.group,item.detail].some(value=>value.toLowerCase().includes(word))));
}

export function mountStudio(nav){
  const byId=id=>document.getElementById(id);
  const rail=byId('studio-rail'),main=document.querySelector('.workbench');
  const shade=document.querySelector('.shade'),toggle=byId('rail-open');
  const mobile=matchMedia('(max-width: 900px)');
  const finder=byId('finder'),query=byId('tool-query'),results=byId('tool-results');
  const trigger=byId('find-tool');
  nav.innerHTML=groups.map(([label,keys])=>`<div class="rail-group">
    <h2>${label}</h2>${keys.map(key=>{
      const [name,path]=navigation[key];
      return `<a class="nav-link" href="#${key}">${icon(path)}${html(name)}</a>`;
    }).join('')}</div>`).join('');
  function drawer(open,restore=true){
    const wasOpen=!shade.hidden;
    shade.hidden=!open;
    rail.inert=mobile.matches&&!open;
    main.inert=open;
    toggle.setAttribute('aria-expanded',String(open));
    document.body.classList.toggle('rail-visible',open);
    if(open)(rail.querySelector('[aria-current="page"]')||rail.querySelector('.nav-link'))?.focus();
    else if(wasOpen&&restore&&mobile.matches)toggle.focus();
  }
  drawer(false);
  mobile.addEventListener('change',()=>drawer(false));
  toggle.onclick=()=>drawer(true);
  rail.querySelector('.rail-close').onclick=shade.onclick=()=>drawer(false);
  rail.addEventListener('click',e=>{
    if(e.target.closest('a, #workspace-backup')&&mobile.matches)drawer(false);
  },true);
  byId('skip').onclick=e=>{
    e.preventDefault();
    if(!shade.hidden)drawer(false);
    byId('content').focus();
  };
  function filter(){
    const matches=findTools(query.value);
    results.innerHTML=matches.map(({key,path,name,detail})=>`<a href="#${key}">${icon(path)}<span><strong>${html(name)}</strong><small>${html(detail)}</small></span></a>`).join('')||
      '<p>No tools found. Try “chat”, “goals” or “camera”.</p>';
    byId('tool-count').textContent=matches.length+' matching tools';
  }
  function open(){
    if(document.querySelector('dialog[open]'))return;
    if(!shade.hidden)drawer(false);
    query.value='';
    filter();
    finder.showModal();
    query.focus();
    results.scrollTop=0;
  }
  if(/Mac|iPhone|iPad/.test(navigator.platform))trigger.querySelector('kbd').textContent='⌘ K';
  trigger.onclick=open;
  byId('finder-close').onclick=()=>finder.close();
  results.addEventListener('click',e=>{if(e.target.closest('a'))finder.close();});
  query.oninput=filter;
  finder.addEventListener('keydown',e=>{
    // A native search input consumes the first Escape when it contains text.
    if(e.key==='Escape'&&!e.isComposing){
      e.preventDefault();
      finder.close();
      return;
    }
    const links=[...results.querySelectorAll('a')];
    if(!links.length)return;
    if(e.key==='Enter'&&e.target===query){e.preventDefault();links[0].click();return;}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    const index=links.indexOf(e.target);
    const to=e.key==='ArrowDown'?index+1:index<0?links.length-1:index-1;
    (links[to]||query).focus();
  });
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
      e.preventDefault();
      if(finder.open)finder.close();else open();
    }else if(!shade.hidden&&e.key==='Escape'){e.preventDefault();drawer(false);}
  });
  window.addEventListener('hashchange',()=>{if(!shade.hidden)drawer(false,false);});
  // Keep deep links discoverable even on short, docked OBS windows.
  return current=>{
    const selected=nav.querySelector('[href="#'+current+'"]');
    const before=nav.querySelector('[aria-current]');
    if(selected===before)return;
    before?.removeAttribute('aria-current');
    selected?.setAttribute('aria-current','page');
    const rect=selected.getBoundingClientRect(),bounds=nav.getBoundingClientRect();
    if(rect.top<bounds.top||rect.bottom>bounds.bottom)
      nav.scrollTop+=rect.top-bounds.top-(bounds.height-rect.height)/2;
  };
}

// Shortcuts use the real field headings. They never unmount a form or hide
// an active poll, unsaved edit or issued action.
export function sectionJump(container,before,selector='section.panel'){
  const targets=[...container.querySelectorAll(selector)].map(s=>s.querySelector('h2')).filter(Boolean);
  if(!before||targets.length<3)return;
  const wrapper=document.createElement('div');
  wrapper.className='section-jump';
  wrapper.innerHTML=`<label>Jump to
    <select aria-label="Jump to section">
      <option value="">Choose a section</option>
      ${targets.map((h,i)=>`<option value="${i}">${html(h.textContent)}</option>`).join('')}
    </select></label>
    <div class="jump-list" role="group" aria-label="Jump to section">
    ${targets.map((h,i)=>`<button type="button" class="quiet small" data-jump="${i}">${html(h.textContent)}</button>`).join('')}
    </div>`;
  const jump=index=>{
    if(index===''||!targets[index])return;
    const heading=targets[index];
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    heading.closest('section').scrollIntoView({block:'start'});
  };
  wrapper.querySelector('select').onchange=e=>{jump(e.target.value);e.target.value='';};
  wrapper.onclick=e=>jump(e.target.dataset.jump);
  before.before(wrapper);
}
