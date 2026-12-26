// Player view is intentionally read-only. The only actions are signing in, signing out and copying chat text.
const $=id=>document.getElementById(id);
const badges={
  habitat:['Who Lives Here?','#b8ed99','M3 12L12 4L21 12M6 9V21H18V9M9 21V16A3 3 0 0 1 15 16V21'],
  post:['The Neighbourhood Post','#ffbc95','M3 5H21V19H3ZM3 6L12 14L21 6M4 18L9 12M20 18L15 12'],
  air:['Borrowed Air','#6df7f2','M2 8H15Q22 8 19 4Q15 1 14 5M4 12H19Q24 12 21 16M2 16H11Q17 16 14 20Q10 22 9 19'],
  chaser:['The Rain Chaser','#ade88c','M5 15A4 4 0 0 1 6 7A6 6 0 0 1 18 8A4 4 0 0 1 19 15ZM7 18L6 21M13 18L12 21M19 18L18 21'],
  cart:['The Last Grain Cart','#ffcf83','M2 4H5L8 16H19L22 8H6M9 20H10M17 20H18M10 5L12 2L15 5'],
  lift:['Lantern Lift','#ffd88d','M6 18L7 8L4 7L12 2L20 7L17 8L18 18ZM7 8H17M12 11V15M9 21H15'],
  orchard:['Orchard Apprentices','#d0ec8d','M12 9Q6 4 4 11Q2 17 9 21L12 20L15 21Q22 17 20 11Q18 4 12 9M12 9Q10 3 7 3M13 6Q14 1 19 2Q18 6 13 6'],
  merchant:['Dungeon Merchant Tycoon','#eca8fa','M3 10L5 4H19L21 10Q18 13 15 10Q12 13 9 10Q6 13 3 10M5 12V20H19V12M9 20V15H14V20'],
  water:['Water for the City','#79eadf','M3 15Q6 12 9 15T15 15T21 15M3 20Q6 17 9 20T15 20T21 20M9 9L12 2L15 9Q12 14 9 9'],
  trade:['Archipelago Trade','#ffd175','M3 15H21L17 20H7ZM11 3V15M8 5L4 12H8ZM14 4L19 12H14Z'],
  temple:['City of the Pantheon','#ffe4a0','M2 8L12 2L22 8ZM5 11V18M10 11V18M14 11V18M19 11V18M2 21H22'],
  village:['Forest Village','#ffcd8e'],
  metro:['Twitch Metropolis','#72efff','M3 21V9H10V21H3ZM10 21V3H18V21H10ZM18 13H21V21H18M14 7V9M14 13V15'],
  food:['Rival Food Truck Street','#ffcc94','M3 11Q3 4 12 4T21 11ZM3 14H21M4 17H20L18 20H6Z'],
  aram:['Minion MOBA · ARAM Chaos','#8ae0ff','M2 10H22M4 10V5M20 10V5M5 20V10H19V20M9 20V17Q12 12 15 17V20'],
  corners:['Corner Wave Wars','#ffc483','M4 4V11L7 14V20H17V14L20 11V4H16V8H14V4H10V8H8V4ZM7 14H17'],
  doom:['Minion MOBA · Doom Bots','#ff9d91','M4 4L8 8L12 6L16 8L20 4V14L12 21L4 14ZM8 12L10 13M16 12L14 13'],
  rift:['The League of Chatters','#f5ce80'],
  party:['Chat Party','#ffc978','M4 5L20 3L21 19L5 21ZM8 9H9M12 12H13M16 15H17'],
  estate:['Streamopoly','#78e9dd'],
  raid:['Tag-Team Raid Boss','#ffab84','M2 4L6 10V17L12 21L18 17V10L22 4L14 6L12 3L10 6ZM9 11L10 13M15 11L14 13'],
  regiment:['Regiment Captains','#abd9ff','M6 22V3Q10 6 14 4T21 4V14Q17 12 14 14T6 13'],
  horde:['Endless Horde','#6df5c2','M6 5H18V8H21V17H16V21H9V17H3V8H6ZM8 10V13M16 10V13M9 17H15'],
  arena:['Ember Arena','#ffc977','M6 8Q4 11 4 15A8 8 0 0 0 20 15L14 2L11 11L6 8ZM10 19L13 14L15 19'],
};
const titles={
  ...Object.fromEntries(Object.entries(badges).map(([key,[name]])=>[key,name])),
  dungeon:'Endless Dungeon',tavern:'Shared Tavern',trails:'Scent Trails',
  aquarium:'Community Aquarium',checkpoint:'Border Checkpoint',climber:'Rage Climber',
  train:'The Midnight Express',farm:'Chatterfield Farm',battler:'Voting Auto-Battler',nonogram:'Community Nonogram'
};
const pathGame=location.pathname.match(/^\/play\/([a-z]+)\/?$/)?.[1]||'';
const game=Object.hasOwn(titles,pathGame)?pathGame:'';

// Small original emblems share the pass's palette. SVG markup is limited to these static shapes.
const dark='#172537',cream='#fff1cd',gold='#ffb855',sea='#49cbcd';
const p=(d,c,s=dark,w=3)=>'<path d="'+d+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>';
const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const rect=(x,y,w,h,r,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+dark+'" stroke-width="3"/>';
const star=(x,y,k,c)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+p('M0 -11L3 -3 11 0 3 3 0 11 -3 3 -11 0 -3 -3Z',c,'none')+'</g>';
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const emblems={
  pass:()=>rect(31,28,101,74,16,'#3f797b')+rect(31,23,101,71,16,'#99e4bc')+
    rect(42,35,79,46,11,dark)+star(81,58,1.67,cream)+dot(55,58,4,sea)+dot(108,58,4,sea),
  dungeon:()=>p('M33 63V48Q33 23 62 23H101Q126 23 126 50V65Z','#af5d43')+
    rect(30,56,100,53,7,'#974b40')+rect(28,52,104,14,5,gold)+p('M44 51Q44 33 52 28H63Q57 39 57 51ZM99 51Q99 37 93 28H105Q114 36 113 51Z',gold)+
    rect(66,52,27,30,6,cream)+dot(79,65,5,dark)+p('M79 66V72','none',dark,4)+star(104,30,1.36,cream),
  tavern:()=>p('M91 49H114C149 48 148 87 107 90H95V78Q133 78 118 61H91Z',gold)+
    rect(42,36,68,74,12,'#dd783a')+p('M52 44H66V96H52ZM84 44H98V96H84Z',gold,'none')+
    p('M41 56Q27 38 47 34Q54 12 75 26Q95 15 103 33Q125 36 107 55Q92 48 80 55V67Q73 79 66 67V53Z',cream)+
    rect(39,88,74,13,6,'#763e36')+dot(52,94,3,gold)+dot(99,94,3,gold),
  trails:()=>p('M92 69Q95 17 140 20Q136 59 92 69Z','#96d96a')+p('M100 56L130 30','none','#387957')+
    p('M64 71L48 51 33 50M64 82L46 99M82 82L89 101M92 78L111 93M87 58L76 30M97 55L110 34','none',cream,4)+
    dot(48,74,19,'#613344')+dot(71,76,13,'#b05245')+dot(92,65,24,'#e57048')+dot(98,64,4,dark)+dot(109,61,3,dark)+
    dot(75,29,5,gold)+dot(111,32,5,gold)+p('M73 47Q78 36 88 45L92 51Z',gold),
  aquarium:()=>p('M67 55Q89 12 111 29L100 57Z','#ef7455')+
    p('M55 66Q87 16 126 63Q96 116 55 72L24 92 29 66 23 44Z','#ffad54')+
    p('M72 48Q59 64 73 85L83 89Q70 66 84 43Z',cream,'none')+p('M91 75Q80 94 99 99L105 82Z','#f16e60')+
    dot(107,61,6,dark)+dot(109,58,2,cream)+dot(129,37,7,'#abf7ff')+dot(117,20,4,'#abf7ff'),
  checkpoint:()=>rect(42,17,78,93,10,'#229b96')+rect(37,12,76,93,9,'#187480')+
    dot(75,48,22,gold)+p('M56 48H94M75 28Q58 48 75 68Q92 48 75 28','none','#94633d',2)+
    p('M57 81H92M57 89H80','none',cream,4)+dot(116,85,21,dark)+dot(116,85,17,'#97efb7')+p('M108 86L114 92 125 78','none',dark,4),
  climber:()=>dot(92,51,38,'#ffd79a')+p('M27 101L50 45 69 59 94 30 140 101Z','#5783b3')+
    p('M50 45L34 81 47 66 54 73 60 56ZM94 30L59 78 80 64 89 71 94 58 115 71Z',cream,'none')+
    p('M93 30V7','none',dark,4)+p('M94 7L123 14 94 23Z','#f45a52')+p('M29 100H140','none',cream,4),
  train:()=>p('M35 113L59 86H103L128 113M48 101H115','none',gold,5)+
    rect(44,20,74,78,14,'#866abe')+rect(51,30,60,32,7,'#222f53')+
    p('M81 31V61M50 68H111','none','#ffc796',4)+rect(58,12,46,15,6,cream)+
    dot(61,83,8,cream)+dot(101,83,8,cream)+p('M72 95H90','none',dark,4),
  farm:()=>p('M83 49Q55 53 36 24Q69 14 83 49ZM82 48Q83 14 117 16Q112 43 82 48Z','#75c564')+
    p('M85 61V25','none','#95cb69',7)+p('M53 51Q74 30 105 45Q127 53 104 77L56 108Q43 110 46 97Z','#f18a42')+
    p('M61 57L74 61M56 75L67 79M84 83L94 73','none','#bf562f',4)+p('M64 50Q74 43 89 50','none','#ffcd76',6),
  battler:()=>p('M43 101L103 20 124 12 120 33 55 108ZM36 12L58 22 119 101 108 109 42 33Z','#d7e7f6')+
    p('M34 79L64 105M95 105L126 78','none',gold,7)+p('M41 39L80 25 119 39 111 80 80 106 50 80Z',gold)+
    p('M51 46L80 35 108 46 102 74 80 94 58 74Z','#b94565')+star(80,62,1.79,cream),
  nonogram:()=>rect(32,13,96,96,10,cream)+many(25,i=>rect(40+i%5*16,21+Math.floor(i/5)*16,15,15,3,
    '0101011111111110111000100'[i]==='1'?'#ed6a76':'#e8e3bb'))
};
const columns=['Warden','Seeker','Mender','Ranger'];
// A static woodcut for the pass. All imagery stays inside the tunnel's
// existing asset allowlist. No player or session data enters this markup.
function winterBanner(){
  const pine=(x,y,size,color)=>`<g transform="translate(${x} ${y}) scale(${size})">
    <path fill="${color}" d="M-1 0v-6h-10l6-8h-4l6-9h-3l6-13 6 13H3l6 9H5l6 8H1v6Z"/>
    <path fill="#bfdcef" opacity=".65" d="M-5-24 0-36l4 9-4-3-5 6Zm-3 10 6-9-2 7Zm0 6 5-6-1 5Z"/>
  </g>`;
  const pines=(count,y,step,size,color)=>many(count,i=>pine((i*step+3)%644,
    y+8*Math.sin(i*4.1),size*(.68+(i*13%15)/25),color));
  const house=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})">
    <path fill="#192838" d="M-27 0v-22l12-14 39 9V0zm30-27v-15h7v16Z"/>
    <path fill="#385164" d="M-14-37h30l13 16h-30Z"/>
    <path fill="#dfedf5" d="M-31-21l15-18h34l9 13-28-3-13-6-12 15Z"/>
    <path fill="#ffb362" d="M-21-20h5v8h-5zm7 0h4v8h-4zM3-16h7v6H3zm12 0h6v6h-6z"/>
    <ellipse rx="27" ry="20" cy="-13" fill="url(#v-light)"/>
  </g>`;
  return `<svg viewBox="0 0 640 160" preserveAspectRatio="xMaxYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="v-night" x2="0" y2="1"><stop stop-color="#182a42"/><stop offset=".68" stop-color="#7297ab"/><stop offset="1" stop-color="#f7aa78"/></linearGradient>
      <radialGradient id="v-light"><stop stop-color="#ffd28a"/><stop offset=".36" stop-color="#fca450" stop-opacity=".54"/><stop offset="1" stop-color="#f67a2c" stop-opacity="0"/></radialGradient>
      <radialGradient id="v-moon"><stop stop-color="#f9fff9"/><stop offset=".34" stop-color="#d0eff7" stop-opacity=".41"/><stop offset="1" stop-color="#d0eff7" stop-opacity="0"/></radialGradient>
    </defs>
    <path fill="url(#v-night)" d="M0 0h640v160H0z"/>
    <circle cx="488" cy="42" r="72" fill="url(#v-moon)"/><circle cx="488" cy="42" r="23" fill="#e1f4f8"/>
    <path fill="#456078" d="M0 40 197 17l130 44 64-26 76 39 80-27 44 4 49-36v129H0Z"/>
    <path fill="#86adc4" d="m327 61 64-26 49 25-25-5-24-14-18 15-2-6Z"/>
    ${pines(51,95,13,1.1,'#315068')}
    <path fill="#87afc6" d="M0 120 279 76 401 94 640 83v77H0Z"/>
    ${pines(38,115,17,1.4,'#1f394d')}
    <path fill="#aac4d4" d="M0 102 345 76l79 44 115-6 101-21v67H0Z"/>
    ${house(448,119,.85)}${house(580,119,.94)}
    <g transform="translate(517 120)">
      <path fill="#1d2a36" d="M-26 1v-10l9-8 6-28v-26h-4v-8h30v8h-4v26l6 28 9 8V1Z"/>
      <path fill="#6d5140" d="M-12-77h24v5h-24zm-6 34h36v4h-36zm-4 19h44v5h-44zM-25-9h50v5h-50z"/>
      <path fill="#ffb763" d="M-9-77H9v3H-9zm2 11h3v15h-3zm6 0h3v15h-3zm6 0h3v15H5zm-14 31H9l2 9h-22zm1 24v-3c0-8 16-8 16 0v3Z"/>
      <ellipse rx="48" ry="28" cy="-70" fill="url(#v-light)"/><ellipse rx="51" ry="38" cy="-22" fill="url(#v-light)"/>
      <path fill="none" stroke="#c4ddec" stroke-width="6" opacity=".6" d="M0-82c-22-15 40-22 29-47"/>
    </g>
    <path fill="#5f8097" d="M0 151 421 112l98 14 121-9v43H0Z"/>
    <path fill="#aec0c8" d="M518 122Q542 129 497 160h70q-5-28-49-38Z"/>
    ${house(476,139,.75)}${house(603,130,.75)}
    ${pine(404,149,2.6,'#13283c')}${pine(435,162,1.9,'#13293c')}${pine(625,154,2.7,'#0f2232')}${pine(581,162,1.75,'#1c3749')}
    <path fill="#162b3b" d="M0 127 371 87 498 160H0Zm546 33 94-33v33Z"/>
    ${many(113,i=>dot(300+i*31%340,i*73%157,.4+i%3*.4,'#e6fbffad'))}
  </svg>`;
}
function theme(id,role='',path='') {
  const key=Object.hasOwn(titles,id)?id:'pass';
  if(document.documentElement.dataset.game===key&&$('art').dataset.role===role&&$('art').dataset.path===path) return;
  document.documentElement.dataset.game=key;
  $('art').dataset.role=role;
  $('art').dataset.path=path;
  const badge=badges[key];
  if(badge){
    document.documentElement.style.setProperty('--accent',badge[1]);
    document.documentElement.style.setProperty('--sky','color-mix(in srgb,'+badge[1]+' 38%, #102338)');
  }
  $('title').textContent=titles[key]||'Chat games';
  document.title=$('title').textContent+' · Lyv! Player pass';
  if(key==='estate'){
    $('art').innerHTML=`<svg viewBox="0 0 180 120">
      <circle cx="98" cy="58" r="48" fill="#fcbd59"/>
      <path d="M56 58h84M54 69h93" stroke="#ffdb89" stroke-width="5"/>
      <path fill="#2babb7" d="M15 89q28-11 59-4t58-2 48 0q-9 25-91 26T15 89"/>
      <path d="M95 13v78" stroke="#122e49" stroke-width="4"/>
      <path d="M93 9v13L67 15Z" fill="#fe654b"/>
      <path d="M91 19Q71 44 35 75L91 70Z" fill="#fff9de"/>
      <path d="M55 57l36-8v12l-53 12Z" fill="#ff6244"/>
      <path d="M100 19Q129 36 145 74L100 70Z" fill="#fff9de"/>
      <path d="M100 19Q106 53 145 74L100 70Z" fill="#e2eadd"/>
      <path d="M29 79Q90 85 157 76L134 96H48Z" fill="#133352"/>
      <path d="M29 79Q90 85 157 76L150 83Q88 91 35 85Z" fill="#fff6d0"/>
      <path d="M13 97q14-6 30-1t28 0 28 0 28 0 28 0 20-1M57 107h23m19-1h18" stroke="#8ef8e7" stroke-width="4" stroke-linecap="round" fill="none"/>
      <path d="M26 30q7-1 11 5 3-6 10-7m91 3q5-2 8 2 3-5 8-5" fill="none" stroke="#fff7d6" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
    return;
  }
  if(key==='rift'){
    $('art').innerHTML=`<svg viewBox="0 0 160 128">
      <circle cx="80" cy="63" r="51" fill="#071419" stroke="#628485"/>
      <path d="M21 38L32 79 80 119 128 79 139 38 80 55Z" fill="#14494b" stroke="#ba9e66" stroke-width="1.6"/>
      <path d="M80 7 122 27 113 77 80 111 47 77 38 27Z" fill="#0a202c" stroke="#ffdc92" stroke-width="3"/>
      <path d="M48 33 71 21V86L55 72Z" fill="#d75954"/><path d="M112 33 89 21V86L105 72Z" fill="#4ab3dd"/>
      <path d="M80 17 90 36 84 65 103 57 99 67 84 73V80L88 85 80 96 72 85 76 80V73L61 67 57 57 76 65 70 36Z" fill="#ffdb8e"/>
      <path d="M80 24 86 35 80 58Z" fill="#fff5d8"/>
      ${star(20,22,.68,cream)}${star(137,92,.9,cream)}${star(20,84,.45,cream)}
    </svg>`;
    return;
  }
  if(key==='village'){
    $('art').innerHTML=winterBanner();
    return;
  }
  if(role){
    $('art').replaceChildren();
    const row=path==='Force'?1:path==='Grace'?2:0;
    $('art').style.backgroundPosition=columns.indexOf(role)*100/3+'% '+row*50+'%';
    return;
  }
  $('art').innerHTML='<svg viewBox="0 0 160 124" xmlns="http://www.w3.org/2000/svg">'+
    dot(81,63,58,'#ffffff0a')+dot(81,63,48,'#fff6af12')+
    '<ellipse cx="83" cy="112" rx="50" ry="8" fill="#07132242"/>'+(badge?dot(80,62,43,badge[1])+`<g transform="translate(49 31) scale(2.6)"><path d="${badge[2]}" fill="none" stroke="${dark}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></g>`:emblems[key]())+
    star(24,32,.71,cream)+star(137,83,.73,'currentColor')+star(21,84,.41,'currentColor')+
    dot(38,14,2,cream)+dot(132,46,2,cream)+dot(122,107,1.6,cream)+'</svg>';
}

let timer,toastTimer,request,expiry=0,countdown,session=false,choiceKey='',statsKey='',busy=false;
const setText=(id,value)=>{
  const text=String(value??'');
  if($(id).textContent!==text) $(id).textContent=text;
};
const notice=(msg)=>{
  clearTimeout(toastTimer);
  setText('toast',msg);
  if(msg) toastTimer=setTimeout(()=>setText('toast',''),2700);
};
function mode(pair) {
  $('whisper').hidden=pair; $('connect').hidden=!pair;
  $('code-tab').setAttribute('aria-pressed',String(!pair));
  $('pair-tab').setAttribute('aria-pressed',String(pair));
  $('code').value='';
  $('code').removeAttribute('aria-invalid');
  $('name').removeAttribute('aria-invalid');
  setText('error','');setText('pair-error','');
}
function resetCopy(){
  $('manual-copy').close();
  $('manual-text').value='';
}
function resetChallenge() {
  resetCopy();
  clearInterval(countdown); expiry=0;
  $('challenge').hidden=true;
  $('gate-intro').hidden=false;
  setText('signin','Connect your player');
  document.querySelector('.modes').hidden=false;
  setText('paired-name',''); setText('command','');
  setText('expires','');notice('');
}
function cancelPair(reason) {
  request?.abort(); request=null;
  clearTimeout(timer);
  resetChallenge();
  mode(true);
  setText('message',reason);
  $('name').focus();
}
function challenge(data,name) {
  $('gate-intro').hidden=true;
  setText('signin','Finish in chat');
  expiry=Date.now()+data.expires*1000;
  document.querySelector('.modes').hidden=true;
  $('connect').hidden=true;
  $('challenge').hidden=false;
  setText('message','');
  setText('paired-name',name);
  setText('command',data.command);
  $('claim-command').focus();
  function tick() {
    const seconds=Math.ceil((expiry-Date.now())/1000);
    if(seconds<=0) {cancelPair('Pairing expired. Get a new command to try again.');return;}
    setText('expires', Math.floor(seconds/60)+'∶'+String(seconds%60).padStart(2,'0'));
  }
  countdown=setInterval(tick,1000);
  tick();
}
function signedOut(reason='') {
  clearTimeout(timer);
  session=false; choiceKey=statsKey='';
  resetChallenge(); mode(false); $('name').value='';
  if(document.querySelector('main').classList.contains('port'))clearPort();
  document.querySelector('main').classList.remove('playing','adventure','winter','league','port');
  clearLeague();
  clearWinter();
  clearHero();
  $('dashboard').hidden=$('logout').hidden=$('user').hidden=true;
  $('gate').hidden=false;
  $('code').value='';
  $('phase').removeAttribute('data-phase');
  setText('phase','Your game');
  setText('message',reason);
  notice('');
  for(const id of ['personal','shared','choices','user','score','turn','players','prompt','hint','note','error']) $(id).replaceChildren();
  theme(game);
}
function stats(id,entries) {
  const list=$(id);
  list.closest('section').hidden=!entries.length;
  populate(list,entries);
}
function populate(list,entries) {
  list.replaceChildren(...entries.map(({label,value})=>{
    const pair=document.createElement('div');
    if(list.id==='situation'||list.id==='vitals')pair.dataset.stat=label;
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=value; pair.append(dt,dd);
    const ratio=/^(\d+)\/(\d+)$/.exec(value);
    if(ratio&&Number(ratio[2])>0) {
      const bar=document.createElement('meter');
      bar.setAttribute('aria-hidden','true');bar.max=Number(ratio[2]);bar.value=Number(ratio[1]);dd.append(bar);
    }
    return pair;
  }));
}
function clearLeague(){
  $('league').hidden=true;
  for(const field of ['role','lane','bars','kda','unlock','result','wait'])$('league-'+field).replaceChildren();
  setText('mine-heading','My stats');
  setText('group-heading','Shared progress');
  setText('copy-help','Tap to copy, then paste in the stream’s chat.');
}

function updateLeague({personal,shared,phase,players,score,note}){
  const mine=new Map(personal.map(({label,value})=>[label,value]));
  const role=personal.find(({label})=>['Lancer','Ranger','Artificer','Warden','Medic','Shade'].includes(label))?.label;
  $('league').hidden=false;
  setText('league-role',(role||'Fighter')+' · Lv. '+mine.get('Level'));
  setText('league-lane',[mine.get('Team'),mine.get('Lane')].join(' · '));
  $('league-lane').dataset.team=mine.get('Team');
  populate($('league-bars'),personal.filter(row=>['Health','XP'].includes(row.label)));
  populate($('league-kda'),personal.filter(row=>['Kills','Deaths','Assists'].includes(row.label)));
  const next=mine.get('Next step');
  const unlock=mine.get('Next unlock');
  setText('league-unlock',phase==='ended'?'':unlock?.startsWith('!')?'Unlock '+unlock:unlock);
  setText('league-result',phase==='ended'?note:mine.get('Last action'));
  const honored=mine.get('You honored'),time=mine.get('Honor time');
  const confirmation=honored?'You honored '+honored+'.':'';
  const prompt=time?(honored?'Send !honor again to change your pick.':'Type !honor @username or !honor #number in chat.')+' '+time+' left.':'';
  const advice=mine.get('Activity')||(next&&!next.startsWith('!')?next:'');
  setText('league-wait',phase==='ended'?[confirmation,prompt].filter(Boolean).join(' '):phase==='open'?advice:'');
  setText('mine-heading',phase==='ended'?'Match results':'Your abilities');
  setText('group-heading','Battlefield');
  setText('copy-help','Copy an order and send it in Twitch chat. Wait 0.8s between orders.');
  const details=phase==='ended'?['Damage','KDA','Honors','MVP','MVP leader']:['Skill','Dash','Ultimate','Rally','My actions'];
  stats('personal',[...personal.filter(row=>details.includes(row.label)),
    {label:'Score',value:score}]);
  stats('shared',[{label:'Players',value:players},...shared.filter(row=>row.label!=='Time left')]);
}

function clearWinter(){
  $('winter').hidden=$('winter-stay').hidden=true;
  $('winter-stores').replaceChildren();
  for(const field of ['weather','forecast','alert','duty','batch','result','stay'])setText('winter-'+field,'');
  for(const row of $('winter-levels').children){
    row.lastElementChild.replaceChildren();
    row.removeAttribute('data-danger');
  }
  setText('mine-heading','My stats');
  setText('group-heading','Shared progress');
  setText('copy-help','Tap to copy, then paste in the stream’s chat.');
}

// Project only the current player's pass. Resources and advice are supplied
// by the host, including the effects of other players between polls.
function updateWinter({personal,shared,phase,score,players,label,number}){
  const mine=new Map(personal.map(row=>[row.label,row.value]));
  const town=new Map(shared.map(row=>[row.label,row.value]));
  $('winter').hidden=false;
  if(phase==='open'&&town.has('Night'))setText('phase','Night '+town.get('Night'));
  const level=mine.get('Level');
  setText('user',[(number?'#'+number+'  ':'')+label,level&&'Level '+level].filter(Boolean).join(' · '));
  setText('winter-weather',town.get('Weather'));
  setText('winter-forecast',town.get('Forecast'));
  setText('winter-alert',phase==='open'?town.get('Alert'):'');
  setText('winter-duty',mine.get('Duty'));
  setText('winter-batch',mine.get('Next batch')||'—');
  setText('winter-result',mine.get('Last action'));
  for(const row of $('winter-levels').children){
    const key=row.dataset.stat;
    const value=(key==='Cold'?mine:town).get(key);
    const dd=row.lastElementChild;
    const n=Number.parseFloat(value);
    if(dd.textContent===value)continue;
    dd.textContent=value||'—';
    if(!Number.isFinite(n))continue;
    const meter=document.createElement('meter');
    meter.setAttribute('aria-hidden','true');
    meter.max=100;meter.value=n;
    dd.append(meter);
    row.toggleAttribute('data-danger',key==='Cold'?n>=75:n<=25);
  }
  setText('mine-heading','Your record');
  setText('group-heading','Village progress');
  setText('copy-help','Copy a command and paste it in Twitch chat.');
  const stock=['Wood','Coal','Meat'];
  populate($('winter-stores'),shared.filter(row=>stock.includes(row.label)));
  stats('personal',[{label:'Points',value:score},...personal.filter(({label})=>
    ['Batches','Builds','Rescues','My actions'].includes(label))]);
  stats('shared',[{label:'Players',value:players},...shared.filter(({label})=>
    ![...stock,'Heat','Hope','Food','Night','Weather','Forecast','Alert'].includes(label))]);
}
async function copy(button) {
  const cmd=button.querySelector('code').textContent;
  const active=()=>button.isConnected&&!button.closest('[hidden]')&&button.querySelector('code').textContent===cmd;
  if(!cmd||!active())return;
  try {
    await navigator.clipboard.writeText(cmd);
    if(!active()) return;
    button.classList.add('copied');
    setTimeout(()=>button.classList.remove('copied'),1600);
    notice(button.id==='claim-command'?'Copied. Send in chat to finish pairing.':button.id==='password-command'?'Copied. Send in chat to request a whisper.':'Copied. Paste in chat to play.');
  } catch {
    if(!active()) return;
    // Local HTTP and browsers with clipboard access disabled still support
    // native selection in a read-only field, even across game refreshes.
    $('manual-text').value=cmd;
    $('manual-copy').showModal();
    $('manual-text').focus();
    $('manual-text').select();
  }
}
$('manual-copy').addEventListener('close',()=>{$('manual-text').value='';});
$('manual-text').addEventListener('click',()=>$('manual-text').select());
$('password-command').addEventListener('click',()=>copy($('password-command')));
let activeGroup='Orders',dungeonChoices=[],seenTurn;
const groupTips={
  Orders:'Your latest order in chat replaces the previous one.',
  Allies:'Choose a seat. A room at the end moves you to that ally.',
  Hero:'Class changes reopen on the next floor.',
  Tactics:'Move or change stance without spending your order.'
};
function clearHero(){
  activeGroup='Orders';dungeonChoices=[];seenTurn=undefined;
  $('ally-number').value='';
  for(const id of ['hero-name','vitals','situation','command-groups','group-tip','room-number'])$(id).replaceChildren();
  for(const id of ['adventurer','hero-name','command-groups','order-destination','ally-filter'])$(id).hidden=true;
}
function updateHero({personal=[],shared=[],phase,choices},role){
  const mine=new Map(personal.map(item=>[item.label,item.value]));
  const team=new Map(shared.map(item=>[item.label,item.value]));
  const location=mine.get(role)?.split(' · ')[0];
  const rooms=shared.filter(({label})=>/^[1-4] /.test(label));
  const destination=$('room-number'),chosen=destination.value;
  const here=rooms.find(({label})=>label.endsWith(' '+location));
  destination.replaceChildren(new Option(here?'Default · '+location+' · '+here.value:'Current room',''),
    ...rooms.map(({label,value})=>new Option(label+' · '+value,label[0])));
  if(rooms.some(({label})=>label[0]===chosen))destination.value=chosen;
  const level=mine.get('Level');
  const headline=[role,level&&'Level '+level].filter(Boolean).join('  ·  ');
  $('adventurer').hidden=false;
  $('hero-name').hidden=!headline;
  setText('hero-name',headline);
  const vitals=['Health','Focus','Relics'];
  populate($('vitals'),vitals.filter(label=>mine.has(label)).map(label=>({label,value:mine.get(label)})));
  const report=[];
  const target=mine.has('Target room')?String(mine.get('Target room')):mine.get('Locked in')?.match(/ in ([1-4])$/)?.[1];
  const next=rooms.find(({label})=>label[0]===target);
  if(team.has('Danger')&&phase!=='ended')report.push({label:'Danger',value:next&&next!==here?
    next.label+' · '+next.value:[location,team.get('Danger')].filter(Boolean).join(' · ')});
  if(phase==='open')report.push({label:'Order',value:mine.get('Locked in')||(choices?.length?'Choose in chat':'Resolving…')});
  if(phase==='open'&&!mine.has('Locked in')&&choices.length&&mine.get('Suggested order'))report.push({label:'Suggested',value:mine.get('Suggested order')});
  if(mine.get('Rune')?.includes('!flare'))report.push({label:'Rune',value:mine.get('Rune')});
  if(mine.has('Last turn'))report.push({label:'Last turn',value:mine.get('Last turn')});
  populate($('situation'),report);
  stats('personal',personal.filter(({label})=>![role,...vitals,'Last turn','Locked in','Level','Target room','Suggested order',...(mine.get('Rune')?.includes('!flare')?['Rune']:[])].includes(label)));
  stats('shared',shared.filter(({label})=>label!=='Danger'));
}
function commandGroup(cmd){
  if(/^!(class|path|hero)\b/.test(cmd))return 'Hero';
  if(/^!(room|bold|safe|steady)\b/.test(cmd))return 'Tactics';
  if(/^!(give|heal|revive) #?\d+(?: in [1-4])?$/.test(cmd))return 'Allies';
  return 'Orders';
}
function selectCommands(){
  const groups=$('command-groups');
  const available=Object.keys(groupTips).filter(name=>dungeonChoices.some(c=>commandGroup(c.cmd)===name));
  groups.hidden=available.length<2;
  if(available.length&&!available.includes(activeGroup))activeGroup=available[0];
  groups.replaceChildren(...available.map(name=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=name;
    b.setAttribute('aria-pressed',String(name===activeGroup));
    b.setAttribute('aria-controls','choices');
    b.addEventListener('click',()=>{
      activeGroup=name;
      for(const peer of groups.children)peer.setAttribute('aria-pressed',String(peer===b));
      displayCommands();
    });
    return b;
  }));
  displayCommands();
}
function displayCommands(){
  const options=dungeonChoices.filter(c=>commandGroup(c.cmd)===activeGroup);
  const allies=activeGroup==='Allies'&&options.length>0;
  const number=allies&&$('ally-number').value.trim().replace(/^#\s*/,'');
  const selected=number?options.filter(c=>c.cmd.match(/\d+/)?.[0]===number):options;
  const orders=activeGroup==='Orders'&&selected.length>0;
  $('order-destination').hidden=!orders;
  $('ally-filter').hidden=!allies;
  let tip=groupTips[activeGroup];
  if(activeGroup==='Hero'){
    if(options.some(c=>c.cmd.startsWith('!class ')))tip='Choose your class before your first order on this floor.';
    if(options.some(c=>c.cmd.startsWith('!path ')))tip+=' Your path is permanent.';
  }
  if(orders&&options.some(c=>c.cmd==='!rally'))tip='You fell. Choose a safer return or risk a counterattack.';
  if(!selected.length)tip=number?'No actions for that player. Clear the number to see everyone.':'';
  setText('group-tip',tip);
  const room=orders&&$('room-number').value;
  const safe=room&&$('room-number').selectedOptions[0].textContent.includes('· Clear');
  buttons(room?selected.filter(c=>!safe||c.cmd!=='!flare').map(c=>({...c,cmd:c.cmd+' in '+room})):selected);
}
$('room-number').addEventListener('change',displayCommands);
$('ally-number').addEventListener('input',displayCommands);

// Only display orders supplied for this account. In particular the last
// number in a bid is a price, not the district, and a quote is not an order.
let portChoices=[],portRolls=[],portDistrict='',portStep='',portQueued='',portMove=true;
const districtOf=cmd=>/^!(?:buy|bid|sell|build|work|market) ([1-6])\b/.exec(cmd)?.[1];
function clearPort(){
  portChoices=[];portRolls=[];portMove=true;
  portDistrict=portStep=portQueued='';
  $('port-wallet').hidden=$('port-districts').hidden=$('port-modes').hidden=$('port-suggestion').hidden=true;
  $('port-suggestion').querySelector('code').textContent='';
  for(const id of ['port-districts','port-order','port-worth','port-cash','port-count'])$(id).replaceChildren();
  setText('actions','Play in chat');
  setText('mine-heading','My stats');
  setText('group-heading','Shared progress');
  setText('copy-help','Tap to copy, then paste in the stream’s chat.');
}
function showDistrict(){
  const moving=portMove&&portRolls.length>0;
  $('port-modes').hidden=!portRolls.length;
  $('port-move').setAttribute('aria-pressed',String(moving));
  $('port-trade').setAttribute('aria-pressed',String(!moving));
  $('port-districts').hidden=moving||!portChoices.length;
  setText('copy-help',moving?'Copy one move or trade into Twitch chat.':'Trades move one tile without prizes. Quotes are free.');
  for(const button of $('port-districts').children){
    button.setAttribute('aria-pressed',String(button.value===portDistrict));
  }
  const selected=moving?portRolls:portChoices.filter(c=>districtOf(c.cmd)===portDistrict);
  const suggestion=$('port-suggestion');
  suggestion.hidden=!portStep||selected.some(c=>c.cmd===portStep);
  suggestion.querySelector('code').textContent=suggestion.hidden?'':portStep;
  setText('port-order',portQueued?'Queued '+portQueued+' · Send a new order to replace it.':'');
  commands(selected,false,null,portStep,'port');
}
$('port-move').addEventListener('click',()=>{portMove=true;showDistrict();});
$('port-trade').addEventListener('click',()=>{portMove=false;showDistrict();});
$('port-suggestion').addEventListener('click',()=>copy($('port-suggestion')));
function updatePort({choices,personal,shared,phase,players}){
  const mine=new Map(personal.map(({label,value})=>[label,value]));
  const open=phase==='open';
  $('port-wallet').hidden=false;
  setText('port-count',players);
  setText('port-worth',mine.get('Net worth'));
  setText('port-cash',mine.get('Cash'));
  const market=shared.find(row=>row.label==='Market')?.value;
  if(open&&market)setText('phase',market);
  setText('mine-heading','My portfolio');
  setText('group-heading','Market rules');
  if(open)setText('actions',mine.get('Position')||'Choose an order');
  const signature=JSON.stringify([phase,personal,shared,choices]);
  if(statsKey===signature)return;
  statsKey=signature;
  const summary=['Net worth','Cash','Try next','Locked in'];
  if(open)summary.push('Position');
  stats('personal',personal.filter(row=>!summary.includes(row.label)&&!row.label.endsWith(' investor')));
  stats('shared',shared.filter(row=>!open||!['Market','Spotlight','Next'].includes(row.label)));
  const orders=open?choices:[];
  portChoices=orders.filter(c=>districtOf(c.cmd));
  portRolls=orders.filter(c=>/^!roll(?: [123])?$/.test(c.cmd)).map(c=>({
    ...c,label:c.destination>=0?c.label.split(' · ')[0]+' · Tile '+(c.destination+1):c.label
  }));
  portQueued=open&&mine.get('Locked in');
  portStep=!portQueued&&orders.find(c=>c.cmd===mine.get('Try next'))?.cmd;
  const districts=new Map(portChoices.map(c=>[districtOf(c.cmd),c.label.split(' · ')[0]]));
  const group=$('port-districts');
  if(districts.size&&!districts.has(portDistrict)){
    portDistrict=districtOf(portQueued||portStep)||districts.keys().next().value;
  }
  if(group.children.length!==districts.size){
    group.replaceChildren(...Array.from(districts,([number,name])=>{
      const b=document.createElement('button');
      b.type='button';b.value=number;
      b.setAttribute('aria-controls','choices');
      const n=document.createElement('span');
      n.textContent=number;
      b.append(n,' '+name);
      b.addEventListener('click',()=>{portDistrict=number;showDistrict();});
      return b;
    }));
  }
  showDistrict();
}
function commands(choices,hero,turn,step,mode='') {
  if(hero&&seenTurn!==turn){seenTurn=turn;$('room-number').value=$('ally-number').value='';choiceKey='';}
  const key=JSON.stringify([hero,choices,step,mode]);
  if(choiceKey===key) return;
  choiceKey=key;
  $('copy-help').hidden=!choices.length;
  $('choices').hidden=!choices.length;
  if(hero){dungeonChoices=choices;selectCommands();}
  else if(step||mode==='port'){
    const suggestOrder=mode==='league'||mode==='port';
    const next=choices.find(c=>c.cmd===step);
    $('winter-stay').hidden=suggestOrder||!!next||!choices.length||step.startsWith('!');
    setText('winter-stay',$('winter-stay').hidden?'':step);
    const focused=$('choices').contains(document.activeElement)&&document.activeElement.querySelector('code')?.textContent;
    const ordered=mode==='port'||!next?choices:[next,...choices.filter(c=>c!==next)];
    buttons(ordered,mode==='port');
    if(next){
      const recommended=$('choices').children[ordered.indexOf(next)];
      recommended.classList.add('recommended');
      recommended.setAttribute('aria-label',recommended.getAttribute('aria-label')+(suggestOrder?' · Suggested order':' · Suggested duty'));
      const label=document.createElement('b');
      label.textContent='Suggested';
      recommended.firstElementChild.prepend(label);
    }
    if(focused){
      const current=[...$('choices').children].find(button=>button.querySelector('code').textContent===focused);
      (current||$('choices').firstElementChild)?.focus({preventScroll:true});
    }
  }else buttons(choices);
}
function buttons(choices,showPrizes=false){
  $('choices').replaceChildren(...choices.map(({cmd,label,detail})=>{
    const button=document.createElement('button');
    button.type='button'; button.className='choice';
    button.setAttribute('aria-label','Copy '+cmd+' · '+label+(showPrizes&&detail?' · '+detail:''));
    button.innerHTML='<span><code></code><small></small></span><svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4Q15 3 13 3H5Q3 3 3 5V13Q3 15 5 15H6"/></svg>';
    button.querySelector('code').textContent=cmd;
    button.querySelector('small').textContent=label;
    if(showPrizes&&detail){
      const prize=document.createElement('small');
      prize.className='prize';
      prize.textContent=detail;
      button.firstElementChild.append(prize);
    }
    button.addEventListener('click',()=>copy(button));
    return button;
  }));
}
function show(data) {
  const {id,label,phase,personal=[],shared=[],choices=[],hint}=data;
  const paired=!session&&!$('gate').hidden;
  if(!session) { resetChallenge(); $('name').value=''; setText('pair-error',''); setText('error',''); }
  session=true;
  const main=document.querySelector('main');
  const port=id==='estate';
  if(!port&&main.classList.contains('port'))clearPort();
  main.classList.toggle('port',port);
  const hero=id==='dungeon';
  const league=id==='rift'&&personal.some(row=>row.label==='Next unlock');
  if(!league&&main.classList.contains('league'))clearLeague();
  main.classList.toggle('league',league);
  const winter=id==='village'&&personal.some(row=>row.label==='Duty');
  const role=hero?personal.find(item=>columns.includes(item.label))?.label:'';
  if(!hero&&main.classList.contains('adventure'))clearHero();
  if(!winter&&main.classList.contains('winter'))clearWinter();
  main.classList.add('playing');
  main.classList.toggle('adventure',hero);
  main.classList.toggle('winter',winter);
  $('gate').hidden=true; $('dashboard').hidden=$('logout').hidden=$('user').hidden=false;
  if(paired){$('title').tabIndex=-1;$('title').focus();}
  if(phase!=='open')resetCopy();
  $('code').value='';
  theme(id,role,hero?personal.find(item=>item.label==='Path')?.value:'');
  $('phase').dataset.phase=phase;
  const left=league&&shared.find(row=>row.label==='Time left')?.value;
  setText('phase',phase==='ended'?'Game over':phase==='paused'?'Paused':left?left+' remaining':'In play');
  setText('user',data.number?'#'+data.number+'  '+label:label);
  setText('message','');
  for (const name of ['score','turn','players','prompt','hint','note']) setText(name,data[name]);
  setText('turn-label',data.cooldownMs?'Cooldown':'Turn');
  if(data.cooldownMs)setText('turn',data.cooldownMs/1000+'s');
  else if(hero&&phase!=='ended')setText('turn',data.turn+1);
  $('note').parentElement.hidden=!data.note;
  $('hint').parentElement.hidden=!hint;
  if(port){
    $('prompt').hidden=phase!=='open';
    if(phase!=='open')setText('actions',phase==='ended'?'Market closed':'Market paused');
    return updatePort(data);
  }
  const signature=JSON.stringify([id,phase,hero&&choices.length>0,personal,shared]);
  if(winter){
    statsKey='';
    updateWinter(data);
  }else if(statsKey!==signature) {
    statsKey=signature;
    if(hero)updateHero(data,role);
    else if(league)updateLeague(data);
    else {
      stats('personal',personal.filter(item=>item.label!=='Points'||Number(item.value)!==Number(data.score)));
      stats('shared',shared);
    }
  }
  const open=phase==='open';
  setText('actions',open?'Play in chat':phase==='ended'?'Round complete':'Game paused');
  $('prompt').hidden=!open;
  if(winter&&!open)$('winter-stay').hidden=true;
  commands(open?choices:[],hero,data.turn,(winter||league)&&open?personal.find(row=>row.label==='Next step')?.value:undefined,league?'league':'');
}
function schedule(delay) {
  clearTimeout(timer);
  if(document.hidden) return;
  if(expiry) timer=setTimeout(()=>post('claim'),delay||2000);
  else if(session) timer=setTimeout(()=>post('status'),delay||3000);
}
async function post(action,body={}) {
  clearTimeout(timer);
  request?.abort();
  const controller=new AbortController();
  request=controller;
  const timeout=setTimeout(()=>controller.abort(),10000);
  let delay;
  busy=!['status','claim'].includes(action);
  if(action==='login')setText('submit','Checking code…');
  if(action==='pair')setText('start-pair','Getting command…');
  $('submit').disabled=$('start-pair').disabled=$('logout').disabled=$('pair-tab').disabled=$('code-tab').disabled=busy;
  try {
    const res=await fetch('/play/'+action,{
      method:'POST',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal
    });
    const data=res.status===204?{}:await res.json();
    if(request!==controller) return;
    if(action==='logout'&&(res.ok||res.status===401)) { signedOut('Signed out.');return; }
    if(action==='pair'&&res.ok&&/^!link [a-z0-9]{4}-[a-z0-9]{4}$/i.test(data.command)&&Number(data.expires)>0) {
      challenge(data,body.name); return;
    }
    if(action==='claim'&&res.ok&&data.waiting) { setText('message','');return; }
    if(res.ok&&data.id) { show(data);return; }
    if(res.status===404) {
      signedOut('This game link is closed. Open the latest link from the stream.');return;
    }
    if(action==='status'&&res.status===401) {
      signedOut(session?'Session ended. Request a fresh code in chat.':'');return;
    }
    if(res.status===429) delay=15000;
    const error=data.error||(res.status===429?'Too many requests. Try again in a minute.':'Unable to open your stats. Please try again.');
    if(action==='claim') {
      if(res.status===401) cancelPair('Pairing expired. Request a new command to try again.');
      else setText('message',error);
    } else if(action==='pair') setText('pair-error',error);
    else if(action==='login') {
      setText('error',error);
      $('code').focus();
    } else if(!session) signedOut(error);
    else setText('message',error);
  } catch {
    if(request!==controller) return;
    if(action==='logout') setText('message','Couldn’t sign out. Check your connection and try again.');
    else if(action==='pair') setText('pair-error','Connection lost. Request a fresh command.');
    else if(action==='claim') setText('message','Connection lost. Retrying…');
    else if(session) setText('message','Reconnecting… Your stats may be out of date.');
    else if(action==='login') setText('error','Connection lost. Try again or request a fresh code in chat.');
    else signedOut('Couldn’t check your session. Check your connection.');
  } finally {
    clearTimeout(timeout);
    if(request===controller) {
      request=null; busy=false;
      setText('submit','View my stats');
      setText('start-pair','Get my pairing command');
      $('code').setAttribute('aria-invalid',String(!!$('error').textContent));
      $('name').setAttribute('aria-invalid',String(!!$('pair-error').textContent));
      $('submit').disabled=$('start-pair').disabled=$('logout').disabled=$('pair-tab').disabled=$('code-tab').disabled=false;
      schedule(delay);
    }
  }
}
$('login').addEventListener('submit',event=>{
  event.preventDefault();
  if(busy) return;
  const raw=$('code').value.replace(/[-\s]/g,'');
  if(!/^[a-zA-Z0-9]{16}$/.test(raw)) {
    $('code').setAttribute('aria-invalid','true');
    setText('error','Enter all 16 letters and numbers from the one-time code.');
    $('code').focus();
    return;
  }
  const code=raw.match(/.{4}/g).join('-');
  $('code').value='';
  setText('error','');
  post('login',{code,game});
});
$('pair-tab').addEventListener('click',()=>{if($('connect').hidden)mode(true);$('name').focus();});
$('code-tab').addEventListener('click',()=>{if($('whisper').hidden)mode(false);$('code').focus();});
for(const [id,error] of [['name','pair-error'],['code','error']]){
  $(id).addEventListener('input',()=>{$(id).removeAttribute('aria-invalid');setText(error,'');});
}
$('pair').addEventListener('submit',event=>{
  event.preventDefault();
  if(busy) return;
  const name=$('name').value.trim();
  if(!name) {setText('pair-error','Enter your chat display name.');$('name').focus();return;}
  setText('pair-error','');setText('message','');
  post('pair',{game,name});
});
$('claim-command').addEventListener('click',()=>copy($('claim-command')));
$('cancel').addEventListener('click',()=>cancelPair(''));
$('logout').addEventListener('click',()=>post('logout'));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) clearTimeout(timer);
  else if(expiry&&!busy) post('claim');
  else if(session&&!busy) post('status');
});
window.addEventListener('pagehide',()=>{
  request?.abort();request=null;
  signedOut();
});
window.addEventListener('pageshow',event=>{if(event.persisted) post('status');});
theme(game);
post('status');
