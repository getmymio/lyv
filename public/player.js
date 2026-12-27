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
  tower:['Dead Air Tower','#9cf4d4'],
  lastshop:['Last Shop Before the Boss','#ffcf89'],
  millwater:['Millwater','#e8bb70'],
  'ferry-hungry':['Ferry Hungry','#ffbd63'],
  'borrowed-walls':['Borrowed Walls','#ffd187'],
  boss:['Boss, Catch!','#62efe5'],
  wagons:['Where the Wagons Were','#ffda8f'],
  aisle:['Aisle 99','#ffe399'],
  cork:['The Crooked Cork','#ffcc82','M9 2H15V5H14V9L20 16Q23 22 16 22H8Q1 22 4 16L10 9V5H9ZM9 5H15M6 14Q9 12 12 14T18 14'],
  seal:['The Fourth Seal','#f5cb80','M4 16L2 5L8 10L12 3L16 10L22 5L20 16ZM5 20H19'],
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
const pathGame=location.pathname.match(/^\/play\/([a-z]+(?:-[a-z]+)*)\/?$/)?.[1]||'';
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
// The private pass can only load its own markup, styles and script.
function shopBanner(){
  return `<svg viewBox="0 0 240 144" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="kiln"><stop stop-color="#ffe5a2"/><stop offset=".44" stop-color="#eb682b"/><stop offset="1" stop-color="#421f30" stop-opacity="0"/></radialGradient>
      <linearGradient id="bronze" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="#fbd489"/><stop offset=".65" stop-color="#915048"/><stop offset="1" stop-color="#523344"/></linearGradient>
      <linearGradient id="steel" x1=".3" x2="1" y2=".9"><stop stop-color="#605062"/><stop offset="1" stop-color="#191d2a"/></linearGradient>
    </defs>
    <circle cx="130" cy="83" r="114" fill="url(#kiln)"/>
    <circle cx="130" cy="82" r="59" stroke="#fff0b3" stroke-width=".8" opacity=".54" fill="none"/>
    ${many(32,i=>`<path fill="#ffce7f" opacity="${i%2?.82:.45}" d="M${24+37*i%198} ${17*i%140}l4-6 -1 5Z"/>`)}
    ${[-1,1].map(side=>`<g transform="translate(130 0) scale(${side} 1)">
      <path fill="#181421" d="M0 39 38 56 56 123 113 149H0Z"/>
      <path fill="url(#bronze)" stroke="#341c2a" stroke-width="2" d="M21 58 44 36 46 12 50 31 66 22 74 4 72 23 85 15 76 28 51 42 56 45 72 43 88 31 81 44 100 41 76 52 53 53 35 70Z"/>
      <path fill="url(#steel)" d="M0 29 21 43 39 39 31 75 39 107 13 129 0 120Z"/>
      <path fill="#14141f" d="M2 77 31 62 22 87 28 103 9 118Z"/>
      <path fill="#ff6034" d="M6 80 27 69 21 81 10 84Z"/>
      <path fill="#fff7a6" d="M8 80 24 73 18 80 12 82Z"/>
      <path fill="url(#bronze)" d="M0 26 16 45 43 30 31 64 0 81 4 66 26 57 31 47 10 55 0 43ZM10 120 30 103 27 81 39 107 12 130Z"/>
      <path fill="#f3ae63" d="M1 27 16 44 43 30 16 48Z"/>
      <path fill="#462b35" d="M38 126 60 104 101 144H16Z"/>
      <path fill="#d59050" d="M34 125 60 103 85 131 60 110Z"/>
    </g>`).join('')}
    <path fill="#deb26b" d="M130 36 141 66 130 118 119 66Z"/>
    <path fill="#78423f" d="M130 36 141 66 130 118Z"/>
    <path fill="#fff1a6" d="M130 44 135 62 130 75 125 62Z"/>
  </svg>`;
}
// A storm-lit skyline drawn locally, including on the player's tunnel.
function towerBanner(){
  return `<svg viewBox="0 0 400 124" preserveAspectRatio="xMaxYMin slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#112439"/><stop offset=".67" stop-color="#366778"/><stop offset="1" stop-color="#f29376"/></linearGradient>
      <radialGradient id="beacon"><stop stop-color="#ffd2a4"/><stop offset=".22" stop-color="#ff705b"/><stop offset="1" stop-color="#ef4a40" stop-opacity="0"/></radialGradient>
    </defs>
    <path fill="url(#dusk)" d="M0 0h400v124H0z"/>
    <circle cx="320" cy="44" r="32" fill="#b6e3de" opacity=".16"/>
    <circle cx="320" cy="44" r="24" fill="#dbf3df"/>
    <path fill="#2d4c5b" d="M0 49h241V34h16v41h24V53h15v31h42V41h24V26h13v48h11V62h14v62H0Z"/>
    <path fill="#182e40" d="M0 72h218V52h27v33h28V70h19v21h54V57h14v45h19V48h16v39h5v40H0Z"/>
    ${many(58,i=>`<path fill="${i%3?'#f9c28a':'#65cfca'}" opacity=".65" d="M${187+i*19%210} ${86+i*13%35}h4v2h-4z"/>`)}
    <path fill="none" stroke="#0d1926" stroke-width="1.7" d="M360 72 354 17l-7 55m4-46 6 10-8 10 10 10-11 9m-4-45h20m-14-6h8M354 24V9"/>
    <path fill="#0c1925" d="M297 124V76h12V62h17V51h14v11h31v13h5v49Z"/>
    <path stroke="#7fa9a5" d="M307 63h63m-73 13h84"/>
    ${many(20,i=>`<path fill="${i%7===2?'#f97159':i%5===4?'currentColor':i%3?'#ffbe78':'#26374b'}" d="M${303+i%5*14} ${81+Math.floor(i/5)*12}h9v7h-9z"/>`)}
    <path fill="#0a1623" d="M0 75h235v16h26V63h18v44h31V94h15v30H0Zm363 49v-23h20V79h17v45Z"/>
    <path d="M238 24q45 84 91 38m-91-38q42 96 91 38m33 1q13 29 38-28" fill="none" stroke="#0c1925"/>
    <circle cx="354" cy="10" r="10" fill="url(#beacon)"/>
    ${many(77,i=>`<path stroke="#bcfaff" opacity=".22" d="M${173+i*31%236} ${i*43%134}l-3 7"/>`)}
  </svg>`;
}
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
  if(key==='climber'){
    document.documentElement.style.removeProperty('--accent');
    document.documentElement.style.removeProperty('--sky');
  }
  if(badge){
    document.documentElement.style.setProperty('--accent',badge[1]);
    document.documentElement.style.setProperty('--sky','color-mix(in srgb,'+badge[1]+' 38%, #102338)');
  }
  $('title').textContent=titles[key]||'Chat games';
  document.title=$('title').textContent+' · Lyv! Player pass';
  if(key==='ferry-hungry'){
    $('art').innerHTML=`<svg viewBox="0 0 180 132">
      ${dot(88,65,58,'#61dad722')}
      ${p('M21 111Q38 100 56 111T92 111T128 111T164 111','none','#64e1df',6)}
      ${p('M26 56H154Q144 104 90 104Q35 104 26 56Z','#db5038',cream,4)}
      ${p('M35 72Q88 101 146 72','none',gold,5)}
      ${p('M97 61L142 11M111 63L163 20','none',gold,5)}
      ${dot(64,47,23,cream)+dot(68,46,13,gold)}
      ${rect(22,53,136,10,5,cream)+star(44,19,.6,cream)}
    </svg>`;
    return;
  }
  if(key==='borrowed-walls'){
    $('art').innerHTML=`<svg viewBox="0 0 180 132">
      ${dot(96,58,53,'#b7e3ff22')}
      ${p('M18 104V32H31V43H43V32H56V83H147V104Z','#7a9ab2')}
      ${rect(116,29,17,44,2,'#9f5037')}
      ${p('M47 108V72L93 29L139 72V108Z','#d68c52')}
      ${p('M38 75L93 19L148 75L140 83L93 39L46 83Z','#eaf7ff')}
      ${p('M93 42V107M48 76H138','none','#633e34',5)}
      ${[58,104].map(x=>rect(x,80,23,21,2,gold)+p('M'+(x+11)+' 82v17','none',cream,3)).join('')}
      ${p('M8 111Q28 102 68 108T155 105L166 115H8Z','#dfedf5')}
      ${star(149,32,.72,cream)+star(65,17,.44,cream)}
    </svg>`;
    return;
  }
  if(key==='wagons'){
    $('art').innerHTML=`<svg viewBox="0 0 180 132">
      <ellipse cx="93" cy="115" rx="68" ry="8" fill="#16242c88"/>
      ${dot(125,46,36,'#ffcc7830')}
      ${rect(39,47,102,47,6,'#bc6f35')}
      ${p('M29 60Q31 18 62 18H111Q140 18 148 60Z','#bb4c31')}
      ${p('M45 57Q53 27 65 22M74 57Q79 28 82 22M104 57Q104 28 100 22M133 57Q129 31 116 22','none',cream,10)}
      ${rect(28,57,122,7,3,gold)}
      ${rect(54,68,24,21,3,'#ffecaa')}
      ${p('M66 69V88M55 79H77M98 93V78Q98 67 108 67T118 78V93Z','#255857')}
      ${rect(30,92,120,7,2,'#754534')}
      ${[57,120].map(x=>dot(x,102,16,dark)+dot(x,102,12,'#e8ab60')+dot(x,102,7,'#874931')+dot(x,102,3,cream)).join('')}
      ${p('M142 65V75M135 91Q137 87 137 83A6 6 0 0 1 149 83Q149 87 152 91Z',gold)}
      ${dot(144,94,3,cream)}
    </svg>`;
    return;
  }
  if(key==='aisle'){
    // A shopping basket, bread and a carton of milk. Keep the pass self-contained.
    $('art').innerHTML=`<svg viewBox="0 0 174 125">
      <ellipse cx="88" cy="106" rx="64" ry="8" fill="#0e241e66"/>
      ${p('M56 78 31 31Q26 18 37 13T54 19L83 71Z','#efab50')}
      ${p('M38 33 50 23M45 47 57 37M52 60 64 50','none',cream,4)}
      ${p('M89 68V32L102 18H124L136 32V68Z',cream)}
      ${p('M89 32H136M124 18 113 32V68H136V32','#82c9d7')}
      ${rect(101,13,23,7,2,'#539fc3')}
      ${dot(101,46,7,'#4293ba')}
      ${p('M23 62H150L138 99Q136 105 128 105H47Q39 105 37 99Z','#15906e')}
      ${rect(20,56,134,12,4,gold)}
      ${p('M54 77 57 95M76 77 77 95M98 77 97 95M120 77 117 95','none','#0b4f42',7)}
      ${p('M47 61 82 26Q86 22 90 26L127 61','none',dark,9)}
      ${p('M47 61 82 26Q86 22 90 26L127 61','none',cream,4)}
    </svg>`;
    return;
  }
  if(key==='cork'){
    $('art').innerHTML=`<svg viewBox="0 0 180 134">
      <defs><linearGradient id="hush" x2=".3" y2="1">
        <stop stop-color="#d6fff0"/><stop offset=".4" stop-color="#23dbc0"/><stop offset="1" stop-color="#126683"/>
      </linearGradient></defs>
      <circle cx="99" cy="72" r="54" fill="#ffb44112" stroke="#eb9f5655"/>
      <g transform="rotate(13 95 65)">
        <path d="M80 9h31l-4 21H84Z" fill="#cf8c52" stroke="#ffd89a" stroke-width="3"/>
        <path d="M77 25h36v8h-5v19a36 36 0 1 1-26 0V33h-5Z" fill="#164552" stroke="#fff0c1" stroke-width="3"/>
        <path d="M64 81q13-11 31-3t31-3a32 32 0 1 1-62 6" fill="url(#hush)"/>
        <path d="M71 84q-1-11 14-21M84 38h22" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>
        <circle cx="111" cy="51" r="12" fill="#a72c2d" stroke="#ffd083" stroke-width="3"/>
        <path d="M111 43l4 8-4 7-4-7Z" fill="#ffd17a"/>
      </g>
      <path fill="#ffda8d" d="M40 53l4 10 9 3-9 3-4 10-3-10-10-3 10-3Zm103 32 3 7 7 2-7 2-3 7-2-7-7-2 7-2Z"/>
    </svg>`;
    return;
  }
  if(key==='lastshop'){
    $('art').innerHTML=shopBanner();
    return;
  }
  if(key==='tower'){
    $('art').innerHTML=towerBanner();
    return;
  }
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
  clearClimb();
  clearShop();
  clearTower();
  document.querySelector('main').classList.remove('playing','adventure','winter','league','port');
  clearLeague();
  clearWinter();
  clearHero();
  $('dashboard').hidden=$('logout').hidden=$('user').hidden=true;
  $('gate').hidden=false;
  $('code').value='';
  $('phase').removeAttribute('data-phase');
  setText('phase','Your game');
  if(game==='ferry-hungry')setText('gate-intro','Type !join in chat to claim a stove. Pair to see your pan and partners, then copy orders into chat.');
  if(game==='borrowed-walls')setText('gate-intro','Claim a cottage with !join in chat before pairing. Check your supplies here and send orders in chat.');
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
    const ratio=/^(\d+(?:\.\d+)?)\/(\d+)$/.exec(value);
    if(ratio&&Number(ratio[2])>0) {
      const bar=document.createElement('meter');
      bar.setAttribute('aria-hidden','true');bar.max=Number(ratio[2]);bar.value=Number(ratio[1]);dd.append(bar);
    }
    return pair;
  }));
}
function clearClimb(){
  $('climb').hidden=$('climb-rivals').hidden=true;
  $('climb-rivals').open=false;
  document.querySelector('main').classList.remove('climber');
  for(const id of ['position','window','levels','slide','line','report','targets']){
    const field=$('climb-'+id);
    field.replaceChildren();
    field.removeAttribute('data-risk');
  }
  setText('mine-heading','My stats');
  setText('group-heading','Shared progress');
  setText('copy-help','Tap to copy, then paste in the stream’s chat.');
  resetCopy();
  notice('');
}
function updateClimb({personal,shared,phase,score,players,note}){
  const mine=new Map(personal.map(({label,value})=>[label,value]));
  const mountain=new Map(shared.map(({label,value})=>[label,value]));
  const ridge=mine.has('West ridge')?'Left':mine.has('East ridge')?'Right':'';
  const status=ridge?ridge+' ridge':mine.has('Escaped')?'Escaped':'Fallen';
  const active=!!ridge&&phase!=='ended';
  const level=Number(mine.get('Ledge'));
  const slide=mountain.get('Avalanche');
  const rise=mountain.get('Line rises');
  const rescue=mountain.get('Escape window');
  const next=Number(mountain.get('Lowest safe'))+1;
  const seconds=Number.parseInt(slide?.split(' in ')[1],10);
  const exposed=active&&slide?.startsWith(ridge)&&mine.get('Route')!=='Anchored';
  const showSlide=active&&slide&&(!rescue||seconds<=Number.parseInt(rescue,10));
  const showRise=active&&rise&&(!rescue||Number.parseInt(rise,10)<=Number.parseInt(rescue,10));
  $('climb').hidden=false;
  setText('climb-position','Ledge '+level+' · '+status);
  setText('climb-window',phase==='ended'?note:rescue?'Rescue · '+rescue+' left':'Summit 28');
  populate($('climb-levels'),['Stamina','Frost','Route'].map(label=>({label,value:mine.get(label)})));
  $('climb-levels').children[1].toggleAttribute('data-risk',Number.parseInt(mine.get('Frost'),10)>=2);
  setText('climb-slide',showSlide?'Avalanche · '+slide:'');
  $('climb-slide').toggleAttribute('data-risk',!!showSlide&&exposed&&seconds<=8);
  setText('climb-line',showRise?(level<next?'Reach ledge ':'Red line rises to ')+next+' in '+rise:'');
  $('climb-line').toggleAttribute('data-risk',!!showRise&&level<next);
  setText('climb-report',mine.get('Last action'));
  if(phase==='open')setText('prompt',mine.get('Next move')||'');
  setText('mine-heading','Your climb');
  setText('group-heading','Mountain');
  setText('copy-help','Copy and send in Twitch chat.');
  stats('personal',[{label:'Score',value:score},...personal.filter(({label})=>
    !['Ledge','Stamina','Route','Frost','Next step','Next move','Last action'].includes(label))]);
  stats('shared',[{label:'Players',value:players},...shared.filter(({label})=>
    !['Avalanche','Line rises','Escape window'].includes(label))]);
}
function clearShop(){
  $('shop').hidden=true;
  document.querySelector('main').classList.remove('lastshop');
  for(const field of ['bench','phase','levels','report'])$('shop-'+field).replaceChildren();
  setText('mine-heading','My stats');
  setText('group-heading','Shared progress');
}
function updateShop({personal,shared,phase,score,players,label,note}){
  const mine=new Map(personal.map(({label,value})=>[label,value]));
  const raid=new Map(shared.map(({label,value})=>[label,value]));
  const rush=Number.parseInt(mine.get('Rush'),10);
  $('shop').hidden=false;
  setText('user',label+' · '+score+' pts');
  setText('shop-bench','Bench '+mine.get('Bench')+' · '+mine.get('Job'));
  setText('shop-phase',phase==='ended'?note:raid.get('Phase'));
  if(phase==='open'){
    setText('phase','Round '+raid.get('Round')+' · '+raid.get('Threat'));
    setText('prompt','Raid focus '+raid.get('Focus')+'. '+(rush?'Your next '+(rush===1?'action counts':'two actions count')+' twice.':
      'Work repeats every six seconds. Three sparks unlock !rush.'));
  }
  populate($('shop-levels'),['Party','Boss','Sparks'].map(label=>({label,value:raid.get(label)??mine.get(label)})));
  setText('shop-report',phase==='ended'?'':mine.get('Last action'));
  setText('mine-heading','Your shift');
  setText('group-heading','Party stock');
  stats('personal',[{label:'Shopkeepers',value:players},...personal.filter(({label})=>
    ['Rush','Deliveries','My actions'].includes(label))]);
  stats('shared',shared.filter(({label})=>!['Party','Boss','Phase','Round','Focus','Threat'].includes(label)));
}
function clearTower(){
  $('tower').hidden=true;
  document.querySelector('main').classList.remove('tower','infected');
  for(const field of ['room','wave','levels','order','incoming','report'])$('tower-'+field).replaceChildren();
  setText('mine-heading','My stats');
  setText('group-heading','Shared progress');
  setText('copy-help','Tap to copy, then paste in the stream’s chat.');
}
function updateTower({personal,shared,phase,score,players,label,note}){
  const mine=new Map(personal.map(({label,value})=>[label,value]));
  const radio=new Map(shared.map(({label,value})=>[label,value]));
  const infected=mine.get('Status')==='Infected';
  document.querySelector('main').classList.toggle('infected',infected);
  $('tower').hidden=false;
  if(phase==='open'){
    const seconds=Number.parseInt(radio.get('Blackout'),10);
    setText('phase','Blackout in '+Math.floor(seconds/60)+'∶'+String(seconds%60).padStart(2,'0'));
    setText('prompt',infected?'Mark a door or jam a channel. The horde locks its targets 24s before impact.':
      'Power the radio or protect a door. Work repeats every six seconds.');
  }
  setText('user',label+' · Channel '+mine.get('Channel'));
  setText('tower-room','Room '+mine.get('Room')+' · '+mine.get('Status'));
  setText('tower-wave',phase==='ended'?note:'Attack in '+radio.get('Attack'));
  const measures=infected?['Survivors','Infected','Radio']:['Health','Door','Supplies','Radio'];
  populate($('tower-levels'),measures.map(label=>({label,value:radio.get(label)??mine.get(label)})));
  const meter=document.createElement('meter');
  meter.setAttribute('aria-hidden','true');
  meter.max=100;
  meter.value=Number.parseInt(radio.get('Radio'),10);
  $('tower-levels').lastElementChild.lastElementChild.append(meter);
  setText('tower-order',mine.get('Order'));
  const damage=Number(mine.get('Incoming'));
  setText('tower-incoming',phase==='ended'||infected?'':damage+(damage===1?' hit':' hits')+' incoming');
  $('tower-incoming').toggleAttribute('data-risk',damage>Number.parseInt(mine.get('Door'),10));
  setText('tower-report',phase==='ended'?'':mine.get('Last action'));
  setText('mine-heading','Your record');
  setText('group-heading','Tower watch');
  setText('copy-help','Tap to copy, then paste in Twitch chat.');
  stats('personal',[{label:'Score',value:score},...personal.filter(({label})=>
    ['My actions','Rescues','Survivor points','Infected points'].includes(label))]);
  stats('shared',[{label:'Players',value:players},...shared.filter(({label})=>
    ![...measures,'Attack','Blackout'].includes(label))]);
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
const aisleJobs={
  '!cover':'Take the next urgent job','!me':'Find my apron','!help':'Show useful jobs',
  '!perk wheels':'Faster detours','!perk scan':'Faster trolley scans','!perk eye':'Get a clue when counting'
};
function aisleChoice(choice){
  const {cmd}=choice;
  const [verb,,option]=cmd.split(' ');
  const label=aisleJobs[cmd]??({
    '!till':option==='express'?'Serve singles first':option==='big'?'Serve trolleys first':'Work the checkout',
    '!stock':option==='long'?'Reserve the detour':'Fill the shelf',
    '!dock':option==='check'?'Count the delivery':'Unload a delivery',
    '!lift':option==='cold'?'Move chilled goods first':'Move a pallet',
    '!count':'Check missing stock','!watch':'Watch for an unpaid basket','!verify':'Check the basket',
    '!trace':'Trace the delivery','!deal':'Discount this shelf','!label':'Correct a price','!clear':'Clear the exit',
    '!rush':'Accept a rush ticket','!drop':'Abandon the ticket and take a warning'
  })[verb];
  return label?{...choice,label}:choice;
}

function clockTime(shift){
  if(!/^\d+s$/.test(shift))return shift;
  const seconds=parseInt(shift,10);
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}

function wagonChoice(choice,_,choices){
  const [verb,,arg]=choice.cmd.split(' ');
  if(verb==='!gift'){
    const other=choices.find(c=>c.cmd!==choice.cmd&&c.cmd.startsWith('!gift '));
    const tool=other?.cmd.split(' ')[2];
    return {...choice,label:tool?'Give '+arg+' · Keep '+tool:'Give this tool'};
  }
  const label={
    '!lend':arg?'Help wagon #'+arg:'Find a neighbour',
    '!trail':'Follow your clue','!echo':'Rig a solo rescue','!row':'Row your guest across',
    '!water':'Water your tree','!pick':'Harvest when ripe','!beam':'Aim the beacon at '+arg,
    '!fish':'Catch a reed','!forage':'Gather a berry','!plant':'Grow a bloom',
    '!build':({pond:'Reed + bloom · Duck',nest:'Reed + berry · Pigeon',garden:'Berry + bloom · Bee'})[arg]
  }[verb];
  return label?{...choice,label}:choice;
}

function commands(choices,hero,turn,step,mode='') {
  if(hero&&seenTurn!==turn){seenTurn=turn;$('room-number').value=$('ally-number').value='';choiceKey='';}
  const key=JSON.stringify([hero,choices,step,mode]);
  if(choiceKey===key) return;
  choiceKey=key;
  $('copy-help').hidden=!choices.length;
  $('choices').hidden=!choices.length;
  if(hero){dungeonChoices=choices;selectCommands();}
  else if(step||(mode&&mode!=='league')){
    const suggestOrder=mode!=='';
    if(mode==='aisle')choices=choices.map(aisleChoice);
    if(mode==='wagons')choices=choices.map(wagonChoice);
    if(mode==='borrowed-walls')choices=choices.map(choice=>choice.cmd.startsWith('!strip ')?
      {...choice,label:'Spend your own roof. You can’t recall the cart.'}:choice);
    if(mode==='climber'){
      const targeted=c=>/^!push \d+$/.test(c.cmd);
      const targets=choices.filter(targeted);
      $('climb-rivals').hidden=!targets.length;
      if(!targets.length)$('climb-rivals').open=false;
      buttons(targets,false,$('climb-targets'));
      choices=choices.filter(c=>!targeted(c)).map(c=>{
        if(c.cmd==='!brace')return {...c,label:'Anchor · +2 stamina'};
        if(c.cmd==='!rest')return {...c,label:'−1 frost · +4 stamina'};
        return c;
      });
    }
    const next=choices.find(c=>c.cmd===step);
    $('winter-stay').hidden=suggestOrder||!!next||!choices.length||step.startsWith('!');
    setText('winter-stay',$('winter-stay').hidden?'':step);
    const focused=$('choices').contains(document.activeElement)&&document.activeElement.querySelector('code')?.textContent;
    const ordered=mode==='port'||mode==='lastshop'||!next?choices:[next,...choices.filter(c=>c!==next)];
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
function buttons(choices,showPrizes=false,list=$('choices')){
  list.replaceChildren(...choices.map(({cmd,label,detail})=>{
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
  const climb=id==='climber'&&personal.some(row=>row.label==='Frost');
  if(!climb&&main.classList.contains('climber'))clearClimb();
  main.classList.toggle('climber',climb);
  const shop=id==='lastshop';
  const court=id==='seal';
  const aisle=id==='aisle';
  const wagons=id==='wagons';
  if(!shop&&main.classList.contains('lastshop'))clearShop();
  main.classList.toggle('lastshop',shop);
  const tower=id==='tower';
  if(!tower&&main.classList.contains('tower'))clearTower();
  main.classList.toggle('tower',tower);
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
  const left=aisle?clockTime(shared.find(row=>row.label==='Shift')?.value):league&&shared.find(row=>row.label==='Time left')?.value;
  const departure=wagons&&shared.find(row=>row.label==='Departure')?.value;
  const journey=departure&&(/^\d+s$/.test(departure)?clockTime(departure)+' to departure':departure);
  setText('phase',phase==='ended'?'Game over':phase==='paused'?'Paused':journey||(left?left+' remaining':'In play'));
  setText('user',aisle||wagons?(wagons?'Wagon #':'Apron #')+String(data.number).padStart(2,'0')+' · '+label:data.number?'#'+data.number+'  '+label:label);
  setText('message','');
  for (const name of ['score','turn','players','prompt','hint','note']) setText(name,data[name]);
  setText('turn-label',data.cooldownMs?'Cooldown':'Turn');
  if(data.cooldownMs)setText('turn',data.cooldownMs/1000+'s');
  else if(hero&&phase!=='ended')setText('turn',data.turn+1);
  $('note').parentElement.hidden=climb||tower||shop||!data.note;
  $('hint').parentElement.hidden=!hint;
  if(port){
    $('prompt').hidden=phase!=='open';
    if(phase!=='open')setText('actions',phase==='ended'?'Market closed':'Market paused');
    return updatePort(data);
  }
  const signature=JSON.stringify([id,phase,hero&&choices.length>0,personal,shared]);
  const shuttered=id==='ferry-hungry'&&personal.some(row=>row.label==='Scorches'&&parseInt(row.value,10)>=2);
  if(id==='ferry-hungry'){
    setText('mine-heading','My stove');
    setText('group-heading','Ferry service');
    setText('user','Stove '+String(data.number).padStart(2,'0')+' · '+label);
    const pan=new Map(personal.map(row=>[row.label,row.value]));
    if(phase==='open')setText('prompt',shuttered?'Two burns. Your stove is closed.':
      [pan.get('Pan'),pan.get('Heat'),pan.get('Queue')].filter(item=>item&&item!=='None').join(' · '));
  }
  const lostHouse=id==='borrowed-walls'&&personal.some(row=>row.label==='Roof'&&row.value==='lost');
  if(id==='borrowed-walls'){
    setText('mine-heading','My household');
    setText('group-heading','Defence of Rookford');
    setText('user','House '+String(data.number).padStart(2,'0')+' · '+label);
    if(phase==='open'&&!lostHouse){
      const home=new Map(personal.map(row=>[row.label,row.value]));
      const cold=home.get('Cold');
      const task=home.get('Order')==='Home'?'Trade · '+home.get('Trade'):home.get('Order');
      setText('prompt',[cold!=='Safe'?'Shelter needed in '+cold:task,'Shelf · '+home.get('Shelf')].join(' · '));
    }
  }
  if(id==='millwater'){
    setText('mine-heading','My block');
    setText('group-heading','Night tram');
    if(phase==='open'){
      const plot=new Map(personal.map(row=>[row.label,row.value]));
      const need=plot.get('Needs');
      setText('prompt',[plot.get('Plot'),plot.get('Business'),plot.get('Credits')+' credits',
        need&&need!=='None'?'Needs '+need:'',plot.get('Queue')!=='Free'?plot.get('Queue'):''].filter(Boolean).join(' · '));
    }
  }
  if(id==='boss'){
    setText('mine-heading','My acrobat');
    setText('group-heading','In the ring');
    if(phase==='open'){
      const fighter=new Map(personal.map(row=>[row.label,row.value]));
      const next=fighter.get('Next shot');
      setText('prompt',[fighter.get('Fighter'),/^\d+s$/.test(next)?'Launch in '+next:next,fighter.get('Last result')].filter(Boolean).join(' · '));
    }
  }
  if(wagons){
    setText('mine-heading','My wagon');
    setText('group-heading','Caravan journal');
    if(phase==='open'){
      const mine=new Map(personal.map(row=>[row.label,row.value]));
      const stop=shared.find(row=>row.label==='Stop')?.value;
      const trail=choices.some(c=>c.cmd.startsWith('!trail '))&&mine.get('Trail');
      const clue=trail?'Clue · '+trail:mine.get('Signal')?'Signal · '+mine.get('Signal'):'Packed '+mine.get('Pack');
      setText('prompt',[stop,clue,mine.get('Next step')].filter(Boolean).join(' · '));
      const supplies=mine.get('Supplies'),homes=mine.get('Homes');
      const journal=[supplies&&supplies!=='Empty'&&('Carrying '+supplies),homes&&homes!=='None yet'&&('Built '+homes)].filter(Boolean);
      if(journal.length){
        setText('hint',[hint,...journal].join(' · '));
        $('hint').parentElement.hidden=false;
      }
    }
  }
  if(aisle){
    const mine=new Map(personal.map(row=>[row.label,row.value]));
    setText('mine-heading','My shift');
    setText('group-heading','Branch receipt');
    if(phase==='open'&&choices.length){
      const lot=mine.get('Lot'),eta=mine.get('Handoff'),rush=mine.get('Rush');
      const handoff=[mine.get('Job'),lot&&lot!=='—'?'Lot '+lot:'',/^\d+s$/.test(eta)?'Handoff in '+eta:eta,
        rush&&rush!=='None'?rush:''].filter(Boolean);
      if(handoff.length)setText('prompt',handoff.join(' · '));
    }
  }
  if(id==='cork'){
    const mine=new Map(personal.map(row=>[row.label,row.value]));
    const ticket=shared.find(row=>row.label==='Ticket')?.value;
    setText('turn-label','Ticket');
    setText('turn',ticket??'—');
    const closed=mine.get('Citations')==='2/2';
    if(phase==='open'){
      const warning=mine.get('Warning deadline');
      setText('prompt',closed?'Your stall has closed. The next night starts with a fresh licence.':
        warning?'Bottle returned · '+mine.get('Liability')+' · '+warning+' · Remedy · '+mine.get('Remedy'):
        [data.prompt,'Dose · '+mine.get('Queued dose'),'Remedy · '+mine.get('Remedy')].join('   /   '));
      setText('hint',warning?
        data.prompt+' · Dose · '+mine.get('Queued dose')+' · '+mine.get('Citations')+' citations':
        mine.get('Purse')+' · '+mine.get('Citations')+' citations · '+mine.get('Recall slips')+' slips · '+mine.get('Pearl')+' pearl');
    }
  }
  if(court){
    const mine=new Map(personal.map(row=>[row.label,row.value]));
    const board=new Map(shared.map(row=>[row.label,row.value]));
    const state=mine.get('Status');
    const debt=mine.get('Debt');
    if(phase==='open'){
      setText('prompt',state==='out'?'Your banner has fallen. Join the next election.':
        state==='captive'?'Captured. Ask another captain to send !ransom '+data.number+'.':
        [mine.get('Court'),mine.get('Order'),board.get('City'),board.get('Next clash')].filter(Boolean).join(' · '));
      setText('hint',debt&&debt!=='None'?'Your next service point goes to '+debt+'.':
        state==='wounded'?'One more rout risks capture. Check the suggested order.':
        [board.get('Seals'),mine.get('Last action')].filter(Boolean).join(' · '));
    }
  }
  if(climb){
    statsKey='';
    updateClimb(data);
  }else if(shop){
    statsKey='';
    updateShop(data);
  }else if(tower){
    statsKey='';
    updateTower(data);
  }else if(winter){
    statsKey='';
    updateWinter(data);
  }else if(statsKey!==signature) {
    statsKey=signature;
    if(hero)updateHero(data,role);
    else if(league)updateLeague(data);
    else {
      const job=aisle&&personal.find(row=>row.label==='Job')?.value;
      stats('personal',personal.filter(item=>item.label!==job&&(item.label!=='Points'||Number(item.value)!==Number(data.score))));
      stats('shared',shared);
    }
  }
  const open=phase==='open';
  setText('actions',open?lostHouse||shuttered?'Spectating':climb&&!choices.length?'Climb complete':'Play in chat':phase==='ended'?'Round complete':'Game paused');
  $('prompt').hidden=!open;
  if(winter&&!open)$('winter-stay').hidden=true;
  const mode=(aisle||wagons||id==='cork'||id==='borrowed-walls'||id==='ferry-hungry')?id:court?'seal':climb?'climber':league?'league':tower?'tower':shop?'lastshop':'';
  const step=(winter||mode)&&open?personal.find(row=>row.label===(aisle?'Next order':'Next step'))?.value:undefined;
  commands(open?choices:[],hero,data.turn,step,mode);
}
function schedule(delay) {
  clearTimeout(timer);
  if(document.hidden) return;
  if(expiry) timer=setTimeout(()=>post('claim'),delay||2000);
  else if(session) timer=setTimeout(()=>post('status'),delay||(!$('climb').hidden&&$('phase').dataset.phase==='open'?1000:3000));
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
