import {heroFrames,slabs} from '../games/climb-frames.js';

// Each short example is a fixed, private chat exchange. The illustrated game
// cards are the same local assets as the host's game library. No game instance
// or chat connection is needed to scrub through a scene.
function step(game,label,copy,title,order,result,art,background=`cards/${game}`){
  return {label,copy,scene:`<div class="tour-game tg-${game}">
    <div class="tg-world">
      <img class="tg-art" alt="" src="/games/${background}.webp">
      <svg class="tg-fx" viewBox="0 0 560 232" fill="none" aria-hidden="true">${art}</svg>
      <span class="tg-title">${title}</span>
    </div>
    <div class="tg-chat">
      <span class="tg-name">mew_52</span><span class="tg-command" data-type>${order}</span>
      <span class="tg-outcome">${result}</span>
    </div>
  </div>`};
}

const pulse=(x,y,r=48)=>`<circle class="tg-pulse" cx="${x}" cy="${y}" r="${r}" stroke="currentColor" stroke-width="4"/>`;
const burst=(x,y)=>`<g transform="translate(${x} ${y})"><g class="tg-burst">
  ${Array.from({length:10},(_,i)=>`<path transform="rotate(${i*36})" d="M0 38v${i%2?14:27}" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`).join('')}
</g></g>`;
const swords=`<g transform="translate(405 139)">
  ${[-1,1].map(side=>`<g class="tg-sword" style="--angle:${side*46}deg">
    <path d="M0-68L-9-49V27H9V-49Z" fill="#2784af" stroke="#d7edff" stroke-width="3"/>
    <path d="M0-62L-6-49V26H0Z" fill="#e8fcff"/>
    <path d="M0 29V57M-19 28H19" stroke="#ffcd68" stroke-width="9" stroke-linecap="round"/>
  </g>`).join('')}
</g>`;
const guard=`<g transform="translate(405 139)"><g class="tg-pop">
  <path d="M0-56Q18-41 44-41V-6Q43 34 0 57Q-43 34-44-6V-41Q-18-41 0-56" fill="#4b2b2c" stroke="#ffd588" stroke-width="5"/>
  <path d="M0-44Q-13-34-34-32V-6Q-33 24 0 45" fill="#428396"/>
  <path d="M0-44Q13-34 34-32V-6Q33 24 0 45" fill="#203d57"/>
  <path d="M0-31L7-10L23-5L7 0L0 28L-7 0L-23-5L-7-10Z" fill="#fff2b8"/>
</g></g>`;

// Crop the same two sprite sheets as the public climb. All three examples
// share a ridge and the same player, including when scrubbing backwards.
function climbSprite(sheet,[l,t,r,b],x,y,w,h){
  return `<svg x="${x-w/2}" y="${y}" width="${w}" height="${h}" viewBox="${l} ${t} ${r-l} ${b-t}" preserveAspectRatio="none" overflow="hidden">
    <image href="/games/climb-${sheet}.webp" width="1254" height="1254"/></svg>`;
}
function ridge(scene){
  const rescue=scene==='escape',storm=scene==='brace';
  const floors=[0,1,2,3].map(i=>{
    const y=201-i*42,level=(rescue?25:0)+i;
    const [frame,top]=slabs[level===28?'summit':level===0?'camp':'stone'];
    return climbSprite('stone',frame,124,y-21*top,163,21)+climbSprite('stone',frame,423,y-21*top,163,21)+
      `<circle cx="280" cy="${y}" r="15" fill="#102038" stroke="#c1daed"/>
      <text x="280" y="${y+6}" fill="#fff7e0" text-anchor="middle" font-size="17">${level}</text>`;
  }).join('');
  const hero=climbSprite('guardians',heroFrames[0],423,-41,40,41);
  const ledge=rescue?159:storm?75:201;
  const snow=`<g class="tg-avalanche">
    <path d="M307 -115H560V-7L535 4 477-9 434 7 396-4 353 5 307-12Z" fill="#bbeaff" opacity=".76"/>
    ${Array.from({length:23},(_,i)=>`<circle cx="${318+i*97%237}" cy="${i*17%71-27}" r="${i%5+2}" fill="#fff"/>`).join('')}
  </g>`;
  return `<path d="M280 0V232" stroke="#fcdfbd" stroke-width="2" stroke-dasharray="3 4"/>
    ${floors}
    ${rescue?climbSprite('guardians',heroFrames[1],135,34,36,41):''}
    <g transform="translate(0 ${ledge})">
      <g class="tg-${scene}">${hero}
        ${storm?`<g class="tg-pop"><circle cx="423" cy="-21" r="30" fill="#9ee9ff30" stroke="#affaff" stroke-width="3"/>
          <path d="M441-24L466 4M461 4H473" stroke="#ffda6c" stroke-width="4"/></g>`:''}
      </g>
    </g>
    ${storm?snow:''}
    <g class="tg-line"><rect y="222" width="560" height="100" fill="#4c122cc7"/>
      <path d="M0 222H560" stroke="#fe5244" stroke-width="6"/>
      <path d="M0 222H560" stroke="#ffdbb7" stroke-width="2"/></g>`;
}

const bed=`<ellipse cx="280" cy="157" rx="123" ry="41" fill="#402414" stroke="#ecbd77" stroke-width="5"/>
  <ellipse cx="280" cy="150" rx="111" ry="33" fill="#774428"/>`;
const plants=ripe=>[-1,0,1].map(i=>`<g transform="translate(${280+i*58} ${152+Math.abs(i)*8})">
  <g class="${ripe?'tg-harvest':'tg-sprout'}">
    <path d="M0 0V-51" stroke="${ripe?'#ffce4d':'#b4f475'}" stroke-width="6"/>
    <path d="M0-16Q-32-14-26-42Q-6-42 0-16M0-30Q-4-55 26-60Q29-34 0-30" fill="${ripe?'#ffbf32':'#9bef68'}" stroke="#303a19" stroke-width="3"/>
    ${ripe?`<path d="M0-43Q-30-66-12-84L-6-79Q-6-91 0-99Q10-87 8-76L16-82Q25-64 0-43" fill="#ffdf70" stroke="#85541f" stroke-width="3"/>`:''}
  </g></g>`).join('');
const rain=Array.from({length:8},(_,i)=>`<path class="tg-drop" style="--delay:${i%3}" d="M${200+i*24} 46l-7 15" stroke="#a1eaff" stroke-linecap="round" stroke-width="7"/>`).join('');
const basket=`<g transform="translate(280 137)"><g class="tg-pop">
  <path d="M-38-15Q0-94 38-15" stroke="#ffe5ae" stroke-width="9"/>
  <path d="M-43-17L-33 29H33L43-17Z" fill="#d58341" stroke="#693919" stroke-width="4"/>
  <path d="M-40-11H40M-36 4H36M-32 18H32" stroke="#ffbd53" stroke-width="7"/>
</g></g>`;

const snow=Array.from({length:32},(_,i)=>`<circle cx="${(i*167)%653}" cy="${(i*97)%296-64}" r="${i%3+1}" fill="white"/>`).join('');
const weather=`<g class="tg-snow">${snow}</g>`;
const coal=`<path d="M-17-8L-8-17L12-14L21 4L8 15L-16 10Z" fill="#152337" stroke="#8fcfff" stroke-width="3"/>
  <path d="M-17-8L-4-4L12-14M-4-4L-1 11" stroke="#58647b" stroke-width="4"/>`;
const mine=[-1,1].map(i=>`<g transform="translate(${280+i*21} 115)"><g class="tg-coal">${coal}</g></g>`).join('');
const flame=`<g class="tg-flame"><path d="M277 158Q220 146 250 89Q251 105 265 108Q253 74 288 46Q282 75 302 97L315 78Q342 148 277 158" fill="#ff7025" stroke="#ffa23d" stroke-width="4"/>
  <path d="M278 157Q251 142 282 97Q288 119 296 124L303 114Q308 159 278 157" fill="#ffe596"/></g>`;

const base=`<g transform="translate(118 184)"><path d="M-19-6L0-36L19-6L0 17Z" fill="#ff7b71" stroke="#ffe2bb" stroke-width="3"/>
  <path d="M0-36V17L19-6Z" fill="#af2740"/></g>`;
const hero=`<circle r="16" fill="#a91b3d" stroke="#ffd095" stroke-width="4"/>
  <path d="M-8 7L0-10L8 7L0 4Z" fill="#fff1c1"/>`;
const tower=`<g transform="translate(417 71)"><path d="M-18 21L-12-12L-19-17V-34H-11V-26H-4V-34H4V-26H11V-34H19V-17L12-12L18 21Z"
  fill="#2265ae" stroke="#a9eaff" stroke-width="4"/><path d="M0-13L7-2L0 9L-7-2Z" fill="#f9fffb"/>
  <rect x="-41" y="-53" width="82" height="13" rx="6" fill="#0a1f3f"/>
  <rect class="tg-hp" x="-38" y="-50" width="76" height="7" rx="3" fill="#8cdfff"/></g>`;
const wave=`<g class="tg-wave"><g transform="translate(166 166)">${hero}</g>
  <g fill="#ff697a" stroke="#fff6d8" stroke-width="3"><circle cx="193" cy="141" r="7"/><circle cx="202" cy="154" r="7"/><circle cx="214" cy="139" r="7"/></g></g>`;

const die=`<g class="tg-die"><rect x="237" y="81" width="86" height="86" rx="18" fill="#bf8743"/>
  <rect x="237" y="72" width="86" height="86" rx="18" fill="#fff3d1" stroke="#fffdf7" stroke-width="4"/>
  <g fill="#2d2340"><circle cx="258" cy="93" r="9"/><circle cx="302" cy="137" r="9"/></g></g>`;
const harbor=build=>`<ellipse cx="184" cy="77" rx="55" ry="45" stroke="#ffffd7" stroke-width="5" stroke-dasharray="10 7"/>
  <g transform="translate(272 98)"><g class="tg-pop">
  <path d="M-26 30V-28H26V30Z" fill="#ffbe54" stroke="#fff4af" stroke-width="4"/>
  <path d="M-13-28V-39H13V-28" fill="#f57845"/>
  <path d="${build?'M-13 0L0-13L13 0M-13 17L0 4L13 17':'M-13 1L-3 12L16-10'}" stroke="#613621" stroke-width="7"/>
  </g></g>`;

// Keep both neighbours in view as one of them changes sides.
function towerRooms(stage){
  const apartment=(x,room,light,inside)=>`<g transform="translate(${x} 80)">
    <rect width="144" height="121" fill="#101b28" stroke="#57758a" stroke-width="3"/>
    <rect x="8" y="8" width="128" height="105" fill="${light}" opacity=".94"/>
    <path fill="#112434" opacity=".22" d="M8 8h128v12H8zm0 80h128v25H8zM8 20v68h7V20z"/>
    <path fill="#112434" d="M14 113V47h41v66Zm98 0V88h24v25ZM66 8h58v11H66z"/>
    <path fill="#ffe2b0" d="M69 12h52v4H69zM47 76h5v5h-5z"/>
    <path fill="#5b5962" d="M18 51h33v16H18zm96 41h20v4h-20zm0 8h20v4h-20z"/>
    <path fill="#23324a" d="M21 54h27v10H21z"/>
    <rect x="14" y="14" width="41" height="28" fill="#112434"/>
    <text x="35" y="36" text-anchor="middle" fill="#fff6d7">${room}</text>
    ${inside}
  </g>`;
  const resident=(coat,turned=false)=>`<g shape-rendering="crispEdges">
    <path fill="#141a2d" d="M70 42h4v-6h24v5h7v18h-4v6h6v23h-5v19h6v6H89V94h-5v19H64v-6h8V89h-6V66h8v-7h-4Z"/>
    <path fill="${turned?'#95ab85':'#f19a63'}" d="M75 46h22v16H80v-5h-5zM66 82h7v7h-7z"/>
    <path fill="#433045" d="M71 48h4v5h4v-7h16v-4h-5v-3H78v3h-7z"/>
    <path fill="#141a2d" d="M88 55h10v3H88zM92 47h4v5h-4z"/>
    <path fill="${coat}" d="M76 64h22v6h4v17H77v-5h-9V69h8z"/>
    <path fill="#10152a" opacity=".42" d="M71 69h5v12h-5zm7 9h22v8H78zm9-13h4v20h-4z"/>
    <path fill="#b6dbce" d="M78 64h15v3H78zm-8 7h6v4h-6z"/>
    <path fill="#3e4c6a" d="M76 91h5v13h-5zm17 0h6v13h-6z"/>
    ${turned?'<path fill="#ff6651" d="M91 47h7v5h-7zm3 12h4v8h-4Z"/>':''}
  </g>`;
  const plank=`<g transform="rotate(-14 34 82)"><path d="M11 82H59" stroke="#ffbb61" stroke-width="12"/>
    <path d="M14 82h4m33 0h4" stroke="#542d38" stroke-width="4"/></g>`;
  const claws=`<path class="tg-pop" d="M12 104 29 54l2 23Zm15 4 17-54 2 23Zm16 0 16-47 1 24Z" fill="#ff6054" stroke="#fff1ab" stroke-width="1.6"/>`;
  const glow=stage===2?'#f97568':'#9deed2';
  const player=`<g transform="translate(179 0) scale(-1 1)">${resident(stage===2?'#a63645':'#da6044',stage===2)}</g>`;
  return apartment(130,17,'#ffca87',resident('#269999')+(stage===1?`<g class="tg-pop">${plank}</g>`:stage===2?plank+claws:''))+
    apartment(286,18,glow,stage===0?`<g class="tg-pop">${player}</g>`:player)+
    `<path d="M355 80 373 29l18 51M361 64l24-1-16-17h8" stroke="#122030" stroke-width="8"/>
      <path d="M355 80 373 29l18 51M361 64l24-1-16-17h8" stroke="${glow}" stroke-width="3"/>
      <circle cx="373" cy="29" r="6" fill="#ff725f"/>`+(stage===0?pulse(373,29,32):'');
}

// The same smith takes a shield order and spends three sparks at the bell.
function smithy(beat){
  const anvil=`<path d="M181 153h137v16l-34 10-6 19 14 10v6h-80v-6l16-10-4-19q-35-2-43-26Z" stroke="#f7c679" stroke-width="3" fill="#243344"/>
    <path d="M186 156h128v6H191Zm54 18h19v23h-12Z" fill="#9abdc6"/>`;
  const smith=`<g transform="translate(147 150)"><g class="${beat?'':'tg-pop'}">
    <path fill="#182132" stroke="#eda755" stroke-width="3" d="M-29 36-22 9Q-43-9-24-40Q1-65 26-35L33-9 18 9 37 41 23 43 27 55H8L2 41-4 55H-24L-21 42Z"/>
    <path fill="#ac4842" d="M-29 39-18 11 18 6 28 36 7 29-7 41Z"/>
    <path fill="#5f98a6" d="M-28-18Q-20-58 10-42L22-30Q-11-35-9-9Z"/>
    <path stroke="#fff6cd" stroke-width="6" d="M4-17V-7M21-17V-7"/>
    <path stroke="#efa570" stroke-width="8" d="M14 14 40 11"/>
  </g></g>`;
  const hammer=`<g class="tg-hammer">
    <path stroke="#de9450" stroke-width="9" d="M179 167l39-65"/>
    <path d="M196 75l59 33-18 26-57-33Z" stroke="#ffd48f" stroke-width="3" fill="#67738b"/>
    <path fill="#d1e0dc" d="M196 78l53 31-7 4-49-29Z"/>
  </g>`;
  const charges=[0,1,2].map(i=>`<path transform="translate(${322+29*i} 43)" d="M0-13 9 0 0 13-9 0Z" fill="#ffae47" stroke="#fff8d9" stroke-width="2"/>`).join('');
  return anvil+smith+(beat?hammer+guard+burst(251,148):pulse(147,150,66))+
    (beat===2?`<g class="tg-spent">${charges}</g><g transform="translate(79 0)">${guard}</g>`:'');
}

function sealScene(beat){
  const banner=(x,number,colour)=>`<g transform="translate(${x} 67)">
    <path d="M-37 0H37V76L0 99L-37 76Z" fill="${colour}" stroke="#ffdb99" stroke-width="4"/>
    <text y="56" fill="#fff2ce" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="34">${number}</text>
  </g>`;
  return banner(148,17,'#983326')+banner(412,18,'#194475')+
    (beat===0?pulse(412,112,66):beat===1?swords:
    `<path d="M189 98 Q280 184 374 98l-24 3m24-3-7 22" fill="none" stroke="#ffd586" stroke-width="7"/>
    <g class="tg-pop"><circle cx="280" cy="138" r="34" fill="#883322" stroke="#ffdc95" stroke-width="5"/>
    <text x="280" y="148" font-size="32" font-weight="bold" text-anchor="middle" fill="#fff3c8">+1</text></g>`);
}

function wagonScene(beat){
  const wagon=(x,n,paint)=>`<g transform="translate(${x} 97)" stroke="#372731" stroke-width="4" stroke-linejoin="round">
    <path d="M-62 32V-6Q-62-51-20-51H20Q62-51 62-6V32Z" fill="${paint}"/>
    <path d="M-54-13Q-51-40-25-40H25Q51-40 54-13" stroke="#ffecb9" stroke-width="8"/>
    <path d="M-68 24H68V43H-68Z" fill="#c57734"/>
    <path d="M-55 47a14 14 0 1 0 28 0a14 14 0 1 0-28 0M27 47a14 14 0 1 0 28 0a14 14 0 1 0-28 0" fill="#ffcd71"/>
    <rect x="-38" y="-13" rx="6" width="76" height="43" fill="#fff7ce"/>
    <text x="0" y="18" fill="#402731" stroke="none" text-anchor="middle" font-weight="bold" font-size="29">#${n}</text></g>`;
  const bell=x=>`<g transform="translate(${x} 113)"><g class="tg-pop" fill="#ffc85c" stroke="#452b23" stroke-width="4">
    <circle cy="20" r="8"/><path d="M-15 3Q-15-17 0-17Q15-17 15 3L23 17H-23Z"/>
    <path d="M-28 5Q-38-9-27-20M28 5Q38-9 27-20" stroke="#fff4c8" stroke-linecap="round"/></g></g>`;
  return wagon(100,'07','#398571')+wagon(460,12,'#cd633c')+
    (beat===0?pulse(100,103,76):bell(341)+(beat===2?bell(219)+
      '<path d="M159 171Q280 203 401 171" stroke="#ffe593" stroke-width="6" stroke-dasharray="12 7"/>':''));
}

function aisleScene(beat){
  if(!beat)return `<g class="tg-pop">
    <path d="M247 86V61a33 33 0 0 1 66 0v25" stroke="#ffce70" stroke-width="10"/>
    <path d="M243 74H317Q317 111 341 117V201H219V117Q243 111 243 74Z" fill="#11614e" stroke="#fff4cc" stroke-width="4"/>
    <rect x="235" y="126" width="90" height="51" rx="7" fill="#ffe399"/>
    <text x="280" y="164" text-anchor="middle" font-size="35" font-weight="800" fill="#153e34">#04</text>
  </g>`;
  const stop=(x,label)=>`<g transform="translate(${x} 144)">
    <rect x="-28" y="-29" width="56" height="58" rx="7" stroke="#fff3cd" stroke-width="3" fill="#135541"/>
    <text y="11" text-anchor="middle" fill="#fff3cd" font-size="32" font-weight="bold">${label}</text>
  </g>`;
  const baskets=Array.from({length:5},(_,i)=>`<g transform="translate(${190+i*45} 98)">
    <g ${beat===1&&i<3?`class="tg-scanned" style="--index:${i}"`:''}>
      <path d="M-11 0L-3-11M11 0L3-11M-17 0H17L12 19H-12Z" fill="#f4ac3e" stroke="#fff4d7" stroke-width="3"/>
    </g>
  </g>`).join('');
  return `<g stroke-linecap="round" stroke-linejoin="round">
    <path d="M108 144H452" stroke="#ffefca" stroke-width="5" stroke-dasharray="9 12"/>
    <path d="${beat===1?'M108 144H452':'M125 144L177 199H383L435 144'}" stroke="#99ffd3" stroke-width="6"/>
    ${stop(74,'B')+stop(486,'4')+baskets}
    <path ${beat===1?'class="tg-scanned" style="--index:2"':''} d="M263 127 297 161M297 127 263 161" stroke="#fa5845" stroke-width="11"/>
    <g class="${beat===1?'tg-short-route':'tg-long-route'}">
      <path d="M-16-12L-9-22H10L16-12V20H-16Z" fill="#fff6dd" stroke="#264235" stroke-width="3"/>
      <path d="M-16-12H16M7-12V19M7-12L10-22" stroke="#44809a" stroke-width="3"/>
      <circle cx="-5" cy="4" r="7" fill="#44809a"/>
    </g>
  </g>`;
}

export const gameGuides={
  'ferry-hungry':{title:'Ferry Hungry',steps:[
    step('ferry-hungry','Claim a stove','Type !join, then !me to find your number. Feed the last ferry and at least one earlier boat.',
      'Breakfast · Fried rice','!join','Stove 17',
      '<g class="tg-pop"><circle cx="280" cy="140" r="44" fill="#173948" stroke="#ffd281" stroke-width="5"/><text x="280" y="152" text-anchor="middle" fill="#fff9de" font-size="34">17</text></g>'+pulse(280,140,51)),
    step('ferry-hungry','Fry an egg','Ready in eight seconds. Playing solo? Send !finish rice for a pantry dish. Make a second dish before the boat leaves.',
      'Egg + rice · Fried rice','!cook egg','Pan open',
      '<path d="M280 152L394 108" stroke="#54302b" stroke-width="20" stroke-linecap="round"/><ellipse cx="265" cy="143" rx="65" ry="46" fill="#203b48" stroke="#96d2d2" stroke-width="4"/><g class="tg-pop"><ellipse cx="265" cy="139" rx="42" ry="31" fill="#fff8dd"/><circle cx="260" cy="139" r="19" fill="#ffad25"/></g>'),
    step('ferry-hungry','Catch the rush','Stove 12 has open noodles. Pass your eggs there to serve two. Watch the travel time. !cool gives up a pan to avoid a burn.',
      'Egg + noodles · 5s to spare','!pass 12','Two fed',
      '<path d="M154 162Q280 6 406 162" stroke="#fff3af" stroke-width="5" fill="none" stroke-dasharray="8 8"/>'+
      [17,12].map((n,i)=>`<g transform="translate(${154+i*252} 155)"><path d="M-43 -10H43Q34 31 0 31T-43 -10" fill="#cb4925" stroke="#ffefce" stroke-width="4"/><text y="16" text-anchor="middle" font-size="24" fill="white">${n}</text></g>`).join('')+pulse(406,156,52))
  ]},
  'borrowed-walls':{title:'The Empty Saddle',steps:[
    step('borrowed-walls','Choose a house','The duke’s horse returned alone. Type !join, then !me. Stay with Hart or switch with !back fox. Lead the most estates at dusk to earn a crown.',
      'Five days to crown a successor','!join','Hart · Keep',
      '<g class="tg-pop"><path d="M225 80H335V137Q335 171 280 196Q225 171 225 137Z" fill="#203f38" stroke="#e4c183" stroke-width="4"/>'+
      '<path d="M253 117L274 147 312 103" fill="none" stroke="#fbe0a8" stroke-width="6"/></g>'+pulse(280,133,52)),
    step('borrowed-walls','Swing an estate','Type !ride ford to take your influence there in four seconds. Pact with an ally using !pact 17. Once they answer with your number, ride apart for a bonus.',
      'Your ally holds the keep','!ride ford','4s to Ford',
      '<path d="M151 158Q218 52 415 152" stroke="#fbe0a8" stroke-width="4" fill="none" stroke-dasharray="10 8"/>'+
      [17,1].map((n,i)=>`<g class="tg-pop"><circle cx="${151+i*264}" cy="152" r="34" fill="#203f38" stroke="#e4c183" stroke-width="4"/><text x="${151+i*264}" y="161" text-anchor="middle" font-size="26" fill="#ffedb6">#${n}</text></g>`).join('')+pulse(415,152,43)),
    step('borrowed-walls','Risk a bribe','A coin usually buys three influence for today. A rival can sacrifice their own influence with !expose to erase every local bribe. Most crowns after five days wins.',
      'Ford · One coin at stake','!bribe','+3 today',
      '<g class="tg-pop"><circle cx="280" cy="141" r="41" fill="#9f6d30" stroke="#ffe2a1" stroke-width="5"/><circle cx="280" cy="141" r="32" stroke="#e2b76f" stroke-width="2"/><text x="280" y="151" fill="#fff1c6" font-size="30" text-anchor="middle">+3</text></g>'+burst(280,141))
  ]},
  millwater:{title:'Millwater',steps:[
    step('millwater','Claim a roof','Choose a mill for bread, works for power or a depot for access. Use !me to find your address.',
      'Feed the neighbourhood','!build mill','Bread supply','<path d="M81 106V59l33-23 33 23v47zM114 59v47" stroke="#ffe1a2" stroke-width="4"/>'),
    step('millwater','Light the loft','Queue another floor. A dark window needs bread, power or access. Upgrade the matching business to help.',
      'Two lit floors per owner on average','!floor 2','Loft queued','<path d="M99 95h23V73H99zM99 62h23V40H99z" fill="#ffca70"/>'),
    step('millwater','Catch the night tram','From 2:00, help finish the line. Keep the housing target lit at 5:45 and 6:00. Watch for extra demand in the last minute.',
      'Connect the town','!works tram','Lay track','<path d="M39 125H307M39 137H307" stroke="#ffdf99" stroke-width="4"/>')
  ]},
  boss:{title:'Boss, Catch!',steps:[
    step('boss','Pick your fighter','Choose one of nine fighters and start the round. Click Fight as boss. Face the attack with ← or →. A jabs, S kicks and D hits high. Viewers type !join.',
      'Ring all three in 3 minutes','!join','Four volleys','<circle cx="278" cy="72" r="34" stroke="#ffdf53" stroke-width="4"/>'),
    step('boss','Break the guard','Tap A A S to strike both sides or A S D to launch. S A D charges forward. A D S spins through low and mid shots. F guards and G throws.',
      'Helmet · Cannon return','!cannon high hook','Hook reversal','<path d="M40 147Q210 0 278 65" stroke="#48e5db" stroke-width="6"/>'),
    step('boss','Spend your meter','Use E at 40 for your signature, R at 60 for your second special or Q at 100 for all heights. Chat can aim low against Jinra’s Bell Palm or high against Brann’s Quarry Break. Use !again to reload.',
      'Jinra · Bell Palm','!sling low','Boot hit','<path d="M40 147Q180 20 278 193" stroke="#ffd33a" stroke-width="6"/>')
  ]},
  wagons:{title:'Where the Wagons Were',steps:[
    step('wagons','Find your wagon','Type !join. You’re wagon 07. A dog waits on the far bank and wagon 12 will ring the first bell.',
      'Fogbound Ferry · Ticket 1','!join','Wagon 07',wagonScene(0)),
    step('wagons','Keep a bell','Give your lamp so you can answer the bell. Always use the ticket number on the board.',
      'Wagon 12 gave a bell','!gift 1 lamp','Bell packed',wagonScene(1)),
    step('wagons','Answer the call','Lend to wagon 12. Both guests cross and you keep the bell. Solo? Row with !row 1 or rig !echo 1.',
      'Two guests for supper','!lend 1 12','Both aboard',wagonScene(2))
  ]},
  aisle:{title:'Aisle 99',steps:[
    step('aisle','Clock in','Type !join to take a job. Use !me to find your apron. Five baskets at Till 2 block the milk from Dock B.',
      'Pennybridge','!join','Apron #04',aisleScene(0)),
    step('aisle','Take the till','Try !till 2 express before the milk leaves. Scan three single items in six seconds and the gate opens.',
      'Till 2 · Five baskets','!till 2 express','Gate open',aisleScene(1)),
    step('aisle','Or drive the cage','Instead, book !stock 4 long before departure. Deliver milk to aisle 4 in 17 seconds, even if the gate stays shut.',
      'Dock B · Dairy 4','!stock 4 long','17s detour',aisleScene(2))
  ]},
  cork:{title:'The Crooked Cork',steps:[
    step('cork','Claim a stall','Type !join to open a stall. Use !me to light it up. The richest brewer with a licence wins.',
      'Wedding feast','!join','Stall 17',pulse(280,114,56)),
    step('cork','Sell a dose','Start with !brew hush for a short dose. A back room sale pays seven but the effect can last until the next job.',
      'Ticket 41','!brew hush back 41','7 silver',pulse(395,145,46)),
    step('cork','Rescue a rival','Two services later the bell falls silent. The maker can pay five with !recall 43. Earn two by mending it for them.',
      'Ticket 43','!mend 17 43','Stall 17 saved',pulse(180,128,54))
  ]},
  seal:{title:'The Fourth Seal',steps:[
    step('seal','Enlist','Type !join and use !me to find your banner. Stag and Raven compete for four seals.',
      'Two courts','!join','Raven #18',sealScene(0)),
    step('seal','Serve','Escort grain at the first crossing. Change to !guard for the assault. Use !flank when the camp is exposed.',
      'Mainz · Crossing','!escort','Move the grain',sealScene(1)),
    step('seal','Ransom','A second rout means capture. Spend your one pardon to free a rival. Their next point goes to your court.',
      'Captain 17 captured','!ransom 17','Raven collects',sealScene(2))
  ]},
  lastshop:{title:'Last Shop Before the Boss',steps:[
    step('lastshop','Join','Type !join to equip the party. Send !me to find your shopkeeper. The Cinder King attacks after 42 seconds.',
      'Open the shop','!join','On duty',smithy(0)),
    step('lastshop','Craft','The party needs shields. Send !ward early. You make another batch every six seconds until you change jobs.',
      'Shields needed','!ward','Making shields',smithy(1)),
    step('lastshop','Boost','At three sparks, !rush doubles your next two actions. Keep !ward to block in battle or switch to !forge to attack.',
      'Three sparks','!rush','Two actions ×2',smithy(2))
  ]},
  tower:{title:'Dead Air Tower',steps:[
    step('tower','Join','Send !join to power the rooftop radio. Get the call out before the four-minute blackout.',
      'Radio on','!join','Room 18',towerRooms(0)),
    step('tower','Cover','Room 17 is under attack. Send !cover 17 to spend a supply on their door. Switch back with !power.',
      'Help next door','!cover 17','Door +1',towerRooms(1)),
    step('tower','Turn','At zero health you join the infected. Send !claw 17 to attack that same door in a future wave.',
      'You turned','!claw 17','Attack queued',towerRooms(2))
  ]},
  dungeon:{title:'Endless Dungeon',steps:[
    step('dungeon','Pick a class','Send !join, then !class warden before your first order resolves. Your guard now blocks 5 damage.',
      'Warden','!class warden','Guard 3 → 5',`<g transform="translate(-125 -17)">${guard+burst(405,139)}</g>`),
    step('dungeon','Block a hit','Send !guard in 4 to enter the Crypt. On resolution you shield every acting ally there.',
      '4 · Crypt','!guard in 4','Guard 5 each',pulse(405,139,68)+guard),
    step('dungeon','Shield bash','Next turn, spend 2 focus with !skill. A Warden adds 4 power and blocks 3 damage per acting hero.',
      'Warden · Shield bash','!skill','+4 power',swords+burst(405,139))
  ]},
  climber:{title:'Rage Climber',steps:[
    step('climber','Climb','Send !climb right to hop now, then twice more at four-second intervals. Stay above the rising red line.',
      'Right ridge','!climb right','Three hops',ridge('ascent'),'climb-valley'),
    step('climber','Brace','Send !brace and hold still to block the avalanche. At 3 frost you freeze out. Use !rest between hits to clear 1 frost.',
      'Avalanche · Right','!brace','Held the ledge',ridge('brace'),'climb-valley'),
    step('climber','Escape','The first escape opens a 15-second rescue window. From ledge 26, spend 2 stamina on !vault to reach 28 and share the win.',
      'Rescue · 15s','!vault','Both escaped',ridge('escape'),'climb-heights')
  ]},
  farm:{title:'Chatterfield Farm',steps:[
    step('farm','Plant grain','Send !sow grain to plant your field. Grain takes 16 seconds to ripen without water.',
      'Your field','!sow grain','Grain planted',bed+plants(false)),
    step('farm','Water','Use !water once before your crop ripens. With 12 seconds left, watering cuts the wait to 9.',
      'Your field','!water','12s → 9s',bed+`<g class="tg-growing">${plants(false)}</g>`+rain),
    step('farm','Harvest','Use !reap when ripe. Each extra 12 seconds you leave it standing adds a bonus coin, up to four.',
      'Ripe grain','!reap','+3 grain',bed+plants(true)+basket+burst(280,101))
  ]},
  village:{title:'Forest Village',steps:[
    step('village','Mine coal','Assign yourself with !mine. You bring in coal every six seconds until you switch jobs or need warmth.',
      'Miner','!mine','+2 coal',weather+mine),
    step('village','Feed the fire','Send !stoke to switch to the furnace. Each batch heats the village using 1 coal or 2 timber.',
      'Firekeeper','!stoke','Heat rises',weather+flame+burst(280,111)),
    step('village','Answer a flare','When a flare appears, send !rescue with six seconds left or more. Each survivor saved restores hope.',
      'Rescue flare','!rescue','Hope rises',weather+`<path class="tg-flare" d="M424 171V67" stroke="#ff9485" stroke-width="6"/>
      <path d="M280 110L424 67" stroke="#fff6d5" stroke-width="4" stroke-dasharray="7 6"/>
      <circle class="tg-rescue" cx="424" cy="67" r="12" fill="#ff6053" stroke="#fff1c7" stroke-width="4"/>`+burst(280,110))
  ]},
  rift:{title:'The League of Chatters',steps:[
    step('rift','Join a team','Type !join. The smaller active team gets you. Your side stays fixed for the match.',
      'Ruby base','!join','Joined Ruby',base+pulse(118,174)+`<g transform="translate(166 166)"><g class="tg-pop">${hero}</g></g>`),
    step('rift','Clear mid','Use !push mid to clear enemy minions and advance with your wave. Orders have a 0.8s cooldown.',
      'Mid lane','!push mid','Push mid',base+tower+`<path class="tg-trail" d="M155 175L359 96" stroke="#ffd7a7" stroke-width="4" stroke-dasharray="8 7"/>`+wave),
    step('rift','Siege','Once you’re in range with an allied minion under the tower, send !siege. Break the tower to reach the core.',
      'Azure tower','!siege','Tower hit',base+`<g class="tg-siege">${tower}</g><g class="tg-arrived">${wave}</g>
        <circle class="tg-shot" cx="328" cy="107" r="8" fill="#fff3b2" stroke="#ff8746" stroke-width="3"/>`+burst(417,71))
  ]},
  estate:{title:'Streamopoly',steps:[
    step('estate','Roll','Send !roll 2 to move two spaces for a smaller prize. Use !roll for a random roll and full rewards.',
      'Ferry Lines','!roll 2','2 spaces',die+burst(280,115)),
    step('estate','Buy a deed','Next market, send !buy 1 to spend 10 coins on Harbor. Each trade moves you one space.',
      '1 · Harbor','!buy 1','Deed · 10c',harbor(false)+pulse(184,77,50)),
    step('estate','Build','On a later turn, send !build 1 to upgrade Harbor for 7 coins. Highest net worth after 16 markets wins.',
      '1 · Harbor','!build 1','Level 2 · 7c',harbor(true)+burst(272,98))
  ]}
};
