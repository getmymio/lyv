// Each short example is a fixed, private chat exchange. The illustrated game
// cards are the same local assets as the host's game library. No game instance
// or chat connection is needed to scrub through a scene.
function step(game,label,copy,title,order,result,art){
  return {label,copy,scene:`<div class="tour-game tg-${game}">
    <div class="tg-world">
      <img class="tg-art" alt="" src="/games/cards/${game}.webp">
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

const climber=`<path d="M0-9L-34-19L-28-11L-39-5L-5 2" fill="#ff6447"/>
  <circle r="21" fill="#151a31" stroke="currentColor" stroke-width="4"/>
  <path d="M-13-2Q-9-23 9-11L17-3Z" fill="currentColor"/>
  <path d="M-4 4H6" stroke="#fff7d9" stroke-width="6" stroke-dasharray="3 4"/>`;
function jump(level){
  const push=level===3;
  return `<g transform="translate(${[0,375,408,412][level]} ${[0,213,182,122][level]})">
    <g class="tg-jump" style="--rise:${[0,31,60,0][level]}px;--stride:${[0,33,4,0][level]}px">${climber}</g>
    ${push?`<g class="tg-rival"><circle r="21" fill="#762a39" stroke="#ffb79a" stroke-width="3"/>
      <text x="0" y="7" text-anchor="middle" fill="#fff8ea" font-size="20" font-weight="700">#7</text></g>`:''}
  </g>${burst(push?461:408,push?122:level===1?182:122)}`;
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

export const gameGuides={
  dungeon:{title:'Endless Dungeon',steps:[
    step('dungeon','Pick a class','Send !join, then !class warden before your first order resolves. Your guard now blocks 5 damage.',
      'Warden','!class warden','Guard 3 → 5',`<g transform="translate(-125 -17)">${guard+burst(405,139)}</g>`),
    step('dungeon','Block a hit','Send !guard in 4 to enter the Crypt. On resolution you shield every acting ally there.',
      '4 · Crypt','!guard in 4','Guard 5 each',pulse(405,139,68)+guard),
    step('dungeon','Shield bash','Next turn, spend 2 focus with !skill. A Warden adds 4 power and blocks 3 damage per acting hero.',
      'Warden · Shield bash','!skill','+4 power',swords+burst(405,139))
  ]},
  climber:{title:'Rage Climber',steps:[
    step('climber','Hop','Send !hop right to climb one ledge on the right ridge. Hops restore 1 stamina. Race to ledge 28.',
      'Right ridge','!hop right','Ledge 1',jump(1)),
    step('climber','Vault','Spend 2 stamina to jump two ledges with !vault right. Stay above the rising red line.',
      'Right ridge','!vault right','Ledge 3',jump(2)),
    step('climber','Shove','If #7 is beside you, !push #7 costs 2 stamina. They drop two ledges, or one with a rope.',
      'Rival wearing spikes','!push #7','#7 drops 2',jump(3))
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
