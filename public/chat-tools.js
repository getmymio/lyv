import {html,title,rows,row,badge} from './ui.js';
import {sectionJump} from './studio.js';

const channel=(all=false)=>`<label>Channel<select name="platform">${all?'<option value="any">All connected chats</option>':''}
  <option value="twitch">Twitch</option><option value="youtube">YouTube</option><option value="kick">Kick</option></select></label>`;
const submit=label=>`<div class="actions"><button type="submit" class="primary">${html(label)}</button></div>`;
const action=(label,kind,data={},style='small')=>`<button type="button" class="${style}" data-bot-action="${html(JSON.stringify({action:kind,...data}))}">${html(label)}</button>`;
const num=(label,name,value,min,max)=>`<label>${label}<input type="number" name="${name}" min="${min}" max="${max}" value="${value}" required></label>`;
const field=(label,name,limit,placeholder='')=>`<label>${label}<input name="${name}" placeholder="${html(placeholder)}" maxlength="${limit}" required></label>`;
const heading=(name,detail)=>`<div class="panel-heading"><div><h2>${name}</h2><p>${detail}</p></div></div>`;
const editor=(kind,body,label)=>`<form data-bot-form="${kind}">${body}${submit(label)}</form>`;
const slot=id=>`<div data-bot-view="${id}"></div>`;
const platformLabel=value=>value==='any'?'All chats':title(value);

export function mountChatTools(root,{json,session,mode}){
  const live=mode==='live';
  const url='/api/chat-tools?mode='+encodeURIComponent(mode);
  const stop=new AbortController(),{signal}=stop;
  let state,writing=false,reading=false,version=0,edited=false;
  root.innerHTML=`<div class="stack" data-chat-tools>
    <section class="panel">
      <div class="panel-heading"><div><h2>${live?'Live chat tools':'Rehearsal chat tools'}</h2>
        <p>${live?'Connect chat in Live desk. Enabling tools allows public replies and scheduled posts until you pause them or restart Lyv!.':
          'Use Audience to send sample messages. Replies appear here only. Rehearsal has its own settings.'}</p>
        <p>Game and quiz controls take priority. Use !queue join and !queue leave during a game.</p>
      </div>${slot('enabled')}</div>
      <p class="feedback" data-feedback role="status" hidden></p>
      <p class="feedback" data-error="true" data-warning role="alert" hidden></p>
      <details><summary>Recent replies and announcements</summary>${slot('log')}</details>
    </section>
    <div class="layout equal">
      <div class="stack">
        <section class="panel stack">${heading('Custom replies','Use {user} for the viewer’s name. Saving an existing command updates it.')}
          ${editor('command.save',`<div class="field-row">${field('Command','command',33,'!socials')}${channel(true)}</div>
            ${field('Reply','reply',280,'Welcome {user}!')}
            <div class="field-row">${num('Cooldown in seconds','cooldown',10,2,3600)}
              ${live?`<label>Who can use it<select name="permission">
                <option value="everyone">Everyone</option>
                <option value="moderator">Twitch mods and broadcaster</option>
                <option value="broadcaster">Twitch broadcaster only</option>
              </select></label>` : ''}</div>`,'Save command')}
          ${slot('commands')}
        </section>
        <section class="panel stack">${heading('Timed posts','Posts repeat while tools are enabled. YouTube messages stop at 200 characters.')}
          ${editor('timer.save',`${field('Message','text',280)}${channel()}<div class="field-row">${num('Interval in seconds','interval',600,60,86400)}${num('Minimum new messages','minLines',5,0,100)}</div>`,'Add timer')}
          ${slot('timers')}
        </section>
        <section class="panel stack">${heading('Quotes','Use !quote for a random quote or !quote 1 for a saved number.'+
          (live?' Twitch moderators and the broadcaster can save one with !addquote followed by the text.':''))}
          ${editor('quote.add',field('Quote','text',240),'Save quote')}${slot('quotes')}
        </section>
        <section class="panel stack">${heading('Loyalty','Approved messages earn points once per interval. Viewers use !loyalty to see their balance and !redeem code to request a reward.')}
          ${editor('loyalty.configure',`<label class="check"><input type="checkbox" name="enabled"> Award points and allow redemptions</label>
            <div class="field-row">${num('Points per award','points',1,1,1000)}${num('Interval in seconds','interval',60,30,3600)}</div>`,'Save loyalty settings')}
          ${slot('balances')}
        </section>
      </div>
      <div class="stack">
        <section class="panel stack">${heading('Viewer queue','!join takes a place. !queue checks position and !leave gives it up. Calling next announces the viewer in their chat.')}
          ${slot('queue')}
        </section>
        <section class="panel stack">${heading('Giveaway','Open entries, invite viewers to type !raffle, then close entries and draw once. The winner is announced in chat.')}
          ${slot('raffle')}${editor('raffle.open',field('Prize','title',90)+channel(),'Open giveaway')}
        </section>
        <section class="panel stack">${heading('Chat poll','Viewers use !vote 1 or a choice name. Each account votes once. Results post when voting closes.')}
          ${slot('poll')}${editor('poll.start',`${field('Question','question',90)}
            <label>Choices, one per line<textarea name="options" required maxlength="180" placeholder="First choice&#10;Second choice"></textarea></label>
            <div class="field-row">${channel()}${num('Voting seconds','seconds',60,15,1800)}</div>`,'Open poll')}
        </section>
        <section class="panel stack">${heading('Reward requests','Points are deducted on request. Mark a delivered reward fulfilled or return the points.')}
          ${slot('pending')}
          <h3>Rewards</h3>
          ${editor('reward.save',`${field('Reward name','name',60,'Choose the next game')}
            <div class="field-row">${field('Code','code',24,'game')}${num('Point cost','cost',10,1,100000)}</div>`,'Save reward')}
          ${slot('rewards')}
        </section>
      </div>
    </div>
  </div>`;
  const area=root.firstElementChild;
  sectionJump(area,area.querySelector('.layout'),'.layout section.panel');
  const find=q=>area.querySelector(q);
  const form=id=>find(`[data-bot-form="${id}"]`);
  const content=new Map();
  function render(id,markup){
    if(content.get(id)===markup)return;
    const view=find(`[data-bot-view="${id}"]`);
    const key=view.contains(document.activeElement)?document.activeElement.dataset.botAction:null;
    view.innerHTML=markup;content.set(id,markup);
    if(key)[...view.querySelectorAll('button')].find(b=>b.dataset.botAction===key)?.focus({preventScroll:true});
  }
  function feedback(message,error=false){
    const feedback=find('[data-feedback]');
    feedback.hidden=!message;
    feedback.textContent=message;
    feedback.dataset.error=String(error);
  }
  function refresh(s){
    state=s;
    const warn=find('[data-warning]');
    warn.textContent=s.warning;warn.hidden=!s.warning;
    render('enabled',action(s.enabled?'Pause tools':live?'Enable live posts':'Enable tools','enabled',{enabled:!s.enabled},s.enabled?'quiet':'primary'));
    render('log',rows(s.log.map(i=>row(`<strong>${html(title(i.platform))}</strong> · ${html(new Date(i.at).toLocaleTimeString())}<p>${html(i.text)}</p>`,badge(title(i.status),i.status==='sent'?'good':''))),'No replies yet.'));
    render('commands',rows(s.commands.map(c=>row(`<strong>${html(c.command)}</strong> · ${html(platformLabel(c.platform))} · ${c.cooldown}s${c.permission==='moderator'?' · Mods and broadcaster':c.permission==='broadcaster'?' · Broadcaster only':''}<p>${html(c.reply)}</p>`,
      action('Edit','edit',{command:c.command})+action('Remove','command.remove',{command:c.command}))),'No saved commands.'));
    render('quotes',rows(s.quotes.map(q=>row(`<strong>#${q.id}</strong> ${html(q.text)}`,action('Remove','quote.remove',{id:q.id}))),'No saved quotes.'));
    render('timers',rows(s.timers.map(t=>row(`<strong>${html(title(t.platform))}</strong> · ${t.interval}s · ${t.minLines||0} new messages<p>${html(t.text)}</p>`,action('Remove','timer.remove',{id:t.id}))),'No timed posts.'));
    const {queue:q,raffle:r,poll:p,loyalty:l}=s;
    render('queue',`<div class="actions">${badge(`${q.entries.length} waiting`)}${action(q.open?'Close entries':'Open queue',q.open?'queue.close':'queue.open')}
      ${q.entries.length?action('Call next','queue.next',{id:q.entries[0].id}):''}</div>`+
      rows(q.entries.map((e,i)=>row(`<strong>${i+1}. ${html(e.name)}</strong> · ${html(title(e.platform))}`,action('Remove','queue.remove',{id:e.id}))),'Nobody waiting.'));
    const pending=r&&['open','closed'].includes(r.phase);
    form('raffle.open').hidden=!!pending;
    render('raffle',r?`<div class="item-copy"><strong>${html(r.title)}</strong> · ${html(title(r.platform))} · ${html(r.phase)}
      <p>${r.count} entries${r.winner?' · Winner '+html(r.winner):''}</p></div>
      <div class="actions">${r.phase==='open'?action('Close entries','raffle.close',{id:r.id}):r.phase==='closed'&&r.count?action('Draw winner','raffle.draw',{id:r.id},'primary'):''}
      ${pending?action('Cancel giveaway','raffle.cancel',{id:r.id}):''}</div>`:'');
    form('poll.start').hidden=!!p?.open;
    render('poll',p?`<div class="item-copy"><strong>${html(p.question)}</strong> · ${html(title(p.platform))}<p>${p.open?'Closes '+html(new Date(p.deadline).toLocaleTimeString()):'Closed'}</p></div>`+
      rows(p.options.map((o,i)=>row(`${i+1}. ${html(o)}`,badge(p.counts[i]+' votes'))))+
      (p.open?action('Close poll','poll.close',{id:p.id}):''):'');
    if(!edited){
      const fields=form('loyalty.configure').elements;
      fields.enabled.checked=l.enabled;fields.points.value=l.points;fields.interval.value=l.interval;
    }
    render('balances',`<details><summary>Top balances</summary>${rows(l.leaders.map(m=>row(`${html(m.name)} · ${html(title(m.platform))}`,badge(m.balance+' points'))),'No points awarded yet.')}</details>`);
    render('pending',rows(l.pending.map(m=>row(`<strong>${html(m.name)}</strong> · ${html(title(m.platform))}<p>${html(m.reward)} · ${m.cost} points</p>`,
      action('Fulfil','reward.resolve',{id:m.id,decision:'fulfilled'})+action('Refund','reward.resolve',{id:m.id,decision:'refunded'}))),'No requests waiting.'));
    render('rewards',rows(l.rewards.map(m=>row(`<strong>${html(m.name)}</strong><p>!redeem ${html(m.code)} · ${m.cost} points</p>`,action('Remove','reward.remove',{code:m.code}))),'No rewards yet.'));
  }
  async function request(value,source){
    if(writing||signal.aborted||(!value&&reading))return;
    const current=++version;
    if(value){writing=true;area.setAttribute('aria-busy','true')}
    else reading=true;
    try{
      const headers={'X-Lyv-Action':await session(),'X-Lyv-Mode':mode};
      const response=await json(url,{signal,headers,...(value?{method:'POST',body:JSON.stringify(value),headers:{...headers,'Content-Type':'application/json'}}:{})});
      if(signal.aborted||current!==version)return;
      if(value){
        if(value.action==='loyalty.configure')edited=false;
        else source?.reset();
        feedback('Changes saved.');
      }
      refresh(response);
    }catch(error){
      if(!signal.aborted&&current===version)feedback(error.message,true);
    }finally{
      if(value){writing=false;area.removeAttribute('aria-busy')}
      else reading=false;
    }
  }
  form('loyalty.configure').addEventListener('input',()=>{edited=true},{signal});
  const commandFields=form('command.save').elements;
  const syncChannel=()=>{
    const restricted=live&&commandFields.permission.value!=='everyone';
    if(restricted)commandFields.platform.value='twitch';
    commandFields.platform.disabled=restricted;
  };
  if(live){
    commandFields.permission.addEventListener('change',syncChannel,{signal});
    form('command.save').addEventListener('reset',()=>{commandFields.platform.disabled=false},{signal});
  }
  area.addEventListener('click',event=>{
    const button=event.target.closest('[data-bot-action]');
    if(!button)return;
    const value=JSON.parse(button.dataset.botAction);
    if(value.action==='edit'){
      const c=state.commands.find(item=>item.command===value.command);
      if(c){
        const fields=form('command.save').elements;
        for(const [key,v] of Object.entries(c))if(fields[key])fields[key].value=v;
        if(live)fields.permission.value=c.permission??'everyone';
        syncChannel();
        fields.reply.focus();
      }
    }else void request(value);
  },{signal});
  area.addEventListener('submit',event=>{
    const source=event.target;
    event.preventDefault();event.stopPropagation();
    const value={action:source.dataset.botForm,...Object.fromEntries(new FormData(source))};
    for(const item of source.querySelectorAll('input[type="number"]'))value[item.name]=item.valueAsNumber;
    if(value.action==='poll.start')value.options=value.options.split(/\r?\n/u).map(v=>v.trim()).filter(Boolean);
    if(value.action==='loyalty.configure')value.enabled=source.elements.enabled.checked;
    void request(value,source);
  },{signal});
  void request();
  const timer=setInterval(()=>{if(!document.hidden)void request()},2500);
  return ()=>{stop.abort();clearInterval(timer)};
}
