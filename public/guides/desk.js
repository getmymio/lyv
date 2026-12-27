import {showArt} from '../show-art.js';

// Three beats per task. Each beat is a small stage with a real control label,
// a demonstrated action and its consequence. All strings are local examples.
const shot=(label,copy,scene)=>({label,copy,scene});
const lesson=(title,...steps)=>({title,steps});
const desk=(title,body,action='')=>`<div class="td-window">
  <div class="td-bar"><b>${title}</b>${action}</div>${body}</div>`;
const swap=(before,after)=>`<div class="td-before">${before}</div><div class="td-after">${after}</div>`;
const aim=(text,quiet=false)=>`<span class="td-button${quiet?' td-soft':''}" data-aim>${text}</span>`;
const input=(label,text,typing=false)=>`<div class="td-input">${label}<span${typing?' data-type':''}>${text}</span></div>`;
const line=(left,right='')=>`<div class="td-line"><span>${left}</span>${right}</div>`;
const tag=text=>`<span class="td-tag">${text}</span>`;
const game=(id='farm')=>`<img class="td-game" src="/games/cards/${id}.webp" alt="">`;
const display=(overlay='',id)=>`<div class="td-feed">${game(id)}${overlay}</div>`;
const lower=text=>`<div class="td-lower">${text}</div>`;
const title='Friday farm night';
const plan={name:'Weekly stream',cues:[{title:'Welcome',seconds:25},{title:'Chat check-in',seconds:60},{title:'Wrap-up',seconds:30}]};
const cueList=()=>plan.cues.map((c,i)=>line(`<em>0${i+1}</em>${c.title}`,i===1?'01:00':i===0?'00:25':'00:30')).join('');
const cue=(index,action='')=>desk(plan.cues[index].title,
  `<div class="td-script">${index?'Pick a question from chat and say hello to the new arrivals.':'Welcome in. Give the room a minute to fill up.'}</div>${action}`,
  tag(index?'01:00':'00:25'));
const phone=body=>`<div class="td-phone">${body}</div>`;
const remote=`<div class="td-keys">${['Next cue','Show timer','Close poll','Clear featured message'].map((t,i)=>`<span ${i===1?'data-aim':''}>${t}</span>`).join('')}</div>`;
const guest=`<div class="td-portrait"><svg viewBox="0 0 160 135" width="160" height="135" fill="currentColor"><path d="M13 141Q16 92 80 92T147 141"/><circle cx="80" cy="51" r="36"/></svg>Alex</div>`;
const message='Can we name the next chicken?';
const comment=`<b>pixel_fox</b>${message}`;
const question=`<div class="td-question">A three-digit lock opens with the smallest even number made of 1, 2 and 3. Which code works?</div>`;
const answers=`<div class="td-answers"><span>A · 123</span><span>B · 132</span><span>C · 231</span><span>D · 312</span></div>`;
const lake=`<svg class="td-lake" viewBox="0 0 560 300" fill="#f6ae7d">
  <circle cx="397" cy="100" r="53"/><path fill="#73547a" d="M0 137 111 62 156 89 234 49 353 122 455 95 560 43V197H0Z"/>
  <path fill="#352f54" d="M0 68 119 97 218 153 346 144 437 122 560 95V190H0Z"/>
  <path fill="#202337" d="m0 102 71 22 31-49 20 58 112 27 193-7 47-48 13 26 19-64 54 47v71H0"/>
  <path fill="#234358" d="M0 170H560V300H0Z"/>
  <path fill="#a88087" d="M0 170H560L231 178 406 184 74 187 269 182Z"/>
  <path stroke="#e2be96" stroke-width="3" d="M298 197h125m-104 15h72m-90 18h40m-107 42h38"/>
  <path d="M0 230h124v14H0zm96 14h11v36H96z" fill="#1b1e2f"/>
  <path d="M87 221 177 147 226 220" fill="none" stroke="#d6dce5" stroke-width="2"/>
  <ellipse cx="226" cy="229" rx="24" ry="5" fill="none" stroke="#bcebdc" stroke-width="2"/>
  <circle cx="226" cy="223" r="7" fill="#ff7d66"/>
</svg>`;
const giveaway='Choose our next crop';
const chat=(who,text)=>line(`<em>${who}</em>${text}`);
const connect=desk('Connections',line('Twitch',aim('Connect'))+line('YouTube')+line('Kick'));
const schedule=()=>desk('Scheduled sessions',line(title,tag('Planned'))+line('19:00','Weekly stream'),aim('Start simulation'));
const source=`<div class="td-stage-name">Campfire lake</div>`;

export const deskGuides={
  dashboard:lesson('Rehearse your opening',
    shot('Check','In Rehearsal, review your opening cue and tick it off on the show checklist.',
      desk('Show checklist',`<div class="td-meter"><i></i></div>
        <div class="td-tick" data-aim="check"><i>✓</i> Review the opening cue</div>
        <div class="td-tick"><i></i> Try the show buttons in rehearsal</div>
        <div class="td-tick"><i></i> Check the simulated destinations</div>`)),
    shot('Start cues','Choose Start cues under Run of show. The opening line and its timer appear together.',
      swap(desk('Run of show',cueList(),aim('Start cues')),cue(0))),
    shot('Advance','Select Next cue when you finish speaking. The timing guide resets for the next line.',
      swap(cue(0,aim('Next cue')),cue(1)))),
  schedule:lesson('Schedule a rehearsal',
    shot('New session','Choose New session to plan a private run in Rehearsal.',
      swap(desk('Scheduled sessions',`<div class="td-score">${showArt(plan)}</div>`,aim('New session')),
        desk('New scheduled session',input('Title',title)+input('Start time on this computer','Friday · 19:00')))),
    shot('Save','Enter a title and local time. Link a show setup, choose destinations and save.',
      swap(desk('New scheduled session',input('Title',title,true)+line('19:00','Weekly stream'),aim('Save')),
        desk('Scheduled sessions',line(title,tag('Planned'))+line('19:00','Weekly stream')))),
    shot('Simulate','When you’re ready, select Start simulation. The real channels stay offline.',
      swap(schedule(),desk('Scheduled sessions',line(title,tag('Simulated live'))+line('Twitch fixture',tag('Ready'))+line('Kick fixture',tag('Ready')))))),
  cues:lesson('Read along with your show',
    shot('Prompter','Open the teleprompter in a second window and move it near your camera.',
      swap(desk('Run of show',line('Weekly stream')+line('3 cues','01:55'),aim('Open teleprompter')),
        `<div class="td-prompt"><span>Weekly stream</span>Welcome in. Give the room a minute to fill up.</div>`)),
    shot('Start','Back in Cue Cards, select Start cues to begin the selected plan.',
      swap(desk('Weekly stream',cueList(),aim('Start cues')),cue(0))),
    shot('Next cue','Advance at your own pace. Next cue changes the line in the teleprompter too.',
      swap(cue(0,aim('Next cue')),`<div class="td-prompt"><span>Chat check-in</span>Pick a question from chat and say hello to the new arrivals.</div>`))),
  launchpad:lesson('Pair a phone without a QR code',
    shot('Get code','On your host PC, choose a local address and enable device access. Keep the code off stream.',
      swap(desk('Phone, tablet and PC Launchpad',input('Local network address','192.0.2.20')+aim('Enable and get a code')),
        desk('Pair Launchpad',line('Pairing code')+'<div class="td-digits">•••• ••••</div>'))),
    shot('Pair','On the same network, open the address shown on the PC. Enter the eight digits and tap Pair device.',
      swap(phone(input('Pairing code','•••• ••••',true)+aim('Pair device')),phone(line('Lyv!',tag('Rehearsal'))+line('Board','Stream controls')))),
    shot('Test','Choose Stream controls on your phone. Try Show timer in Rehearsal and check the display.',
      swap(phone(remote),display('<div class="td-timer">01:30</div>')))),
  livedesk:lesson('Review a held message',
    shot('Connect','In Live, select Connect beside your provider and finish sign-in. This demo uses a sample account.',
      swap(connect,desk('Connections',line('Twitch',tag('Connected'))+line('YouTube')+line('Kick')))),
    shot('Find it','Set Message view to Held for review. Filter chat by a viewer’s name to find their message.',
      desk('Live chat',line('Message view','Held for review (1)')+input('Filter chat','pixel_fox',true)+`<div class="td-arrive">${chat('pixel_fox','Can we name it?')}</div>`)),
    shot('Approve','Read the message before choosing Approve. Approved messages can trigger enabled live rules.',
      swap(desk('Held for review',chat('pixel_fox','Can we name it?')+aim('Approve')),
        desk('Approved chat',chat('pixel_fox','Can we name it?')+line('Held for review','0'))))),
  guests:lesson('Check a guest before going on air',
    shot('Invite','Choose Invite guest, name the guest and select Create invite.',
      swap(desk('Guest Room',line('Guest access')+line('Guests join this computer.'),aim('Invite guest')),
        desk('Invite guest',input('Guest name','Alex')+'<span class="td-button">Create invite</span>'))),
    shot('Share','Copy the invitation and send it privately. Wait for the guest to join.',
      swap(desk('Alex',input('Guest access','••••••••••••••••')+aim('Copy invite')),
        desk('Cameras',line('Alex',tag('Connected'))))),
    shot('Preview','Select Start private preview to check the picture before using the camera on air.',
      swap(desk('Backstage preview',line('Alex',tag('Connected'))+aim('Start private preview')),guest))),
  obs:lesson('Preview a scene in OBS',
    shot('Prepare','In OBS, enable the WebSocket server and Studio Mode. Find the port and password in OBS settings.',
      desk('OBS WebSocket',line('Port','4455')+line('Password','•••••••••••')+'<div class="td-arrive">'+line('Studio Mode',tag('On'))+'</div>')),
    shot('Connect','Switch Lyv to Live. Enter your OBS port and password, then choose Connect to OBS.',
      swap(desk('OBS',input('Port','4455',true)+aim('Connect to OBS')),desk('OBS',line('Connected to OBS.',tag('Connected'))+line('Scene',title)))),
    shot('Preview','Choose a scene and use Preview selected scene. Switch scene changes the program output.',
      swap(desk('Studio Mode',input('Scene',title)+aim('Preview selected scene')),display(tag('Preview'))))),
  widgets:lesson('Put a title on the display',
    shot('Write','Choose Lower third. Type a short title in Text, then save it.',
      desk('Lower third',input('Text',title,true)+aim('Save text'))),
    shot('Show','Select Show. Check the title over your scene in the rehearsal display.',
      swap(desk('Lower third',line(title),aim('Show')),display(lower(title)))),
    shot('Hide','Select Hide to clear the lower third. The text stays saved for next time.',
      swap(desk('Lower third',display(lower(title)),aim('Hide',true)),display()))),
  audience:lesson('Feature a chat message',
    shot('Send','In Rehearsal, add a viewer name and message under Simulate chat. Send the test message.',
      desk('Simulate chat',input('Viewer name','pixel_fox')+input('Message',message,true),aim('Send test message'))),
    shot('Feature','Find the message under Audience messages and select Feature. Check the display.',
      swap(desk('Audience messages',`<div class="td-bubble">${comment}</div>`,aim('Feature')),display(lower(comment)))),
    shot('Clear','Choose Clear on that message to take it off the display.',
      swap(desk('Audience messages',display(lower(comment)),aim('Clear',true)),display()))),
  chattools:lesson('Draw a giveaway winner',
    shot('Open','Enable tools in Rehearsal. Enter a prize under Giveaway, choose a channel and open entries.',
      swap(desk('Giveaway',input('Prize',giveaway,true)+aim('Open giveaway')),desk('Giveaway',line(giveaway,tag('Open'))+line('!raffle','0 entries')))),
    shot('Entries','Viewers enter with !raffle. Check the entries before you close the giveaway.',
      desk('Giveaway',chat('pixel_fox','!raffle')+'<div class="td-arrive">'+chat('mossy_9','!raffle')+line(giveaway,tag('2 entries'))+'</div>')),
    shot('Draw','Select Close entries, then Draw winner. Check the name before announcing the result.',
      swap(desk('Giveaway',line(giveaway,tag('Closed'))+line('2 entries')+aim('Draw winner')),desk('Giveaway',line(giveaway)+'<div class="td-winner">pixel_fox</div>')))),
  games:lesson('Try a game with a practice crowd',
    shot('Choose','Select a game from the library to see its preview, chat commands and round settings.',
      swap(`<div class="td-library">${['dungeon','climber','farm','village','rift','estate','tower','lastshop','seal','cork','aisle','wagons','boss','millwater','borrowed-walls','ferry-hungry'].map(id=>`<div ${id==='farm'?'data-aim':''}>${game(id)}</div>`).join('')}</div>`,display(lower('Chatterfield Farm')))),
    shot('Rehearse','Under Round setup, review Show on OBS at start and choose Start rehearsal.',
      swap(desk('Round setup',line('Show on OBS at start')+line('Replace names with player numbers')+aim('Start rehearsal')),display(tag('Rehearsal')))),
    shot('Add players','Choose a rehearsal size and select Add players. Send crowd to work makes them play.',
      swap(desk('Try a move',line('Rehearsal size','20')+aim('Add players')),display(lower('20 players'))))),
  quiz:lesson('Run your first chat quiz',
    shot('Load','With an empty question bank, choose Load example quiz. For a full game show, open Trivioza.',
      swap(desk('Question bank',line('Add a question')+aim('Load example quiz')),desk('Question bank',line('Warm-up')+line('Quick maths')+line('Final round')))),
    shot('Start','Enable “Accept viewer answers in chat” and start the quiz. Viewers send one answer, such as !answer B.',
      swap(desk('Run a quiz',line('Accept viewer answers in chat',tag('On'))+aim('Start quiz')),desk('Warm-up',question+answers))),
    shot('Reveal','Select Reveal answer after the last response. The example’s correct code is 132.',
      swap(desk('Warm-up',question+answers,aim('Reveal answer')),desk('Warm-up',question+'<div class="td-correct">'+answers+'</div>')))),
  fishing:lesson('Catch a fish with chat',
    shot('Start','Set the round length and keep Automatic reeling on for delayed streams. Select Start fishing.',
      swap(desk('Set up a round',line('Round length','5 minutes')+line('Automatic reeling',tag('On'))+aim('Start fishing')),lake+source)),
    shot('Cast','Ask chat to type !fish. Each viewer casts their own line.',
      lake+lower('<b>pixel_fox</b><span data-type>!fish</span>')+'<div class="td-ripple"></div>'),
    shot('Reel','Automatic reeling lands a bite after two seconds. In manual mode, type !reel within 18 seconds of a bite.',
      lake+'<div class="td-fish"><svg width="95" height="60" viewBox="0 0 100 60" fill="#ffcb7c"><path d="M0 5 26 23Q60-14 100 30 60 73 26 37L0 55Z"/><circle cx="78" cy="25" r="4" fill="#24202c"/></svg></div>'+lower('pixel_fox · !reel')))
};
