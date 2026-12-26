import {button, count, detail, html, section, title} from './ui.js';

export function streamWidgets(room,field){
  const f=room.chatFeed??{enabled:false,platform:'any',lines:6,seconds:60};
  const selected=field('chatFeed','platform',f.platform);
  const feed=section('Rolling chat',`<form data-form="chatFeed">
    <label>Source<select name="platform">${['any','twitch','youtube','kick','local'].map(k=>
      `<option value="${k}"${selected===k?' selected':''}>${k==='any'?'All channels':title(k)}</option>`).join('')}</select></label>
    <div class="field-row">
      <label>Lines<input name="lines" type="number" min="1" max="30" value="${html(field('chatFeed','lines',f.lines))}" required></label>
      <label>Seconds on screen<input name="seconds" type="number" min="5" max="120" value="${html(field('chatFeed','seconds',f.seconds))}" required></label>
    </div>
    <label class="inline"><input type="checkbox" name="enabled"${field('chatFeed','enabled',f.enabled)?' checked':''}> Publish approved messages</label>
    <div><button type="submit">Save chat feed</button></div>
  </form>`,{detail:'Only new approved messages appear. Commands stay hidden. Choose Rolling chat in Browser Sources for a separate feed.',
    actions:f.enabled?button('Hide now','chatFeed.save',{enabled:false,lines:f.lines,seconds:f.seconds,platform:f.platform},'danger small'):''});
  const counters=section('Stream counters',`
    <form data-form="counterCreate">
      <div class="field-row"><label>Name<input name="name" required maxlength="60" placeholder="Wins" value="${html(field('counterCreate','name',''))}"></label>
      <label>Starting value<input name="value" type="number" required min="-999999999" max="999999999" value="${html(field('counterCreate','value',0))}"></label></div>
      <div><button type="submit">Add counter</button></div>
    </form>
    ${(room.counters??[]).map(c=>`<div class="stream-counter">
      <h3>${html(c.name)} <span>${count(c.value)}</span></h3>
      <div class="actions">
        ${button('−1','counter.adjust',{id:c.id,operation:'add',amount:-1})}
        ${button('+1','counter.adjust',{id:c.id,operation:'add',amount:1})}
        ${button('Reset','counter.adjust',{id:c.id,operation:'reset'})}
        ${button(c.visible?'Hide':'Show','counter.toggle',{id:c.id,visible:!c.visible})}
      </div>
      ${detail('Edit '+c.name,`<form data-counter-edit="${html(c.id)}">
        <label>Name<input name="name" required maxlength="60" value="${html(field('counter:'+c.id,'name',c.name))}"></label>
        <button type="submit" value="rename">Rename</button>
        <label>Value<input name="amount" type="number" min="-999999999" max="999999999" required value="${html(field('counter:'+c.id,'amount',c.value))}"></label>
        <button type="submit" value="set">Set value</button>
        ${button('Delete counter','counter.remove',{id:c.id},'small danger')}</form>`)}
    </div>`).join('')}
    ${detail('Import Mymio counters',`<label>Local JSON file<input id="import-counters" type="file" accept=".json,application/json"></label>
      <p class="muted">Choose Mymio metadata.json or an exported counters file. Only counter IDs, names and values go to Lyv. New counters start hidden. Existing counters are never overwritten.</p>`)}
  `,{detail:'Give each total its own OBS source. Control values here, in Launchpad or with an Audience rule.'});
  return `<div class="widget-list">${feed}${counters}</div>`;
}

export function readCounters(data){
  const counters=data?.stream_counters??data?.counters;
  if(!Array.isArray(counters)||!counters.length)throw new Error('Choose a Mymio file containing saved counters.');
  return counters.map(c=>({id:c?.id,name:c?.name,value:c?.value}));
}

export function streamOutput(value,showing,options,now=Date.now()){
  const selected=options.get('counter');
  const lines=showing('chat-feed')?(value.chatFeed??[]).filter(row=>row.expiresAt>now):[];
  const feed=lines.length?`<section class="display-card stream-feed">${lines.map(row=>
    `<div data-expiry="${Number(row.expiresAt)}"><small>${html(title(row.platform))}</small> <b>${html(row.name)}</b> ${html(row.text)}</div>`).join('')}</section>`:'';
  const counters=showing('counter')?(value.counters??[]).filter(c=>!selected||c.id===selected).map(c=>
    `<section class="display-card"><h2>${html(c.name)}</h2><strong>${count(c.value)}</strong></section>`).join(''):'';
  return feed+counters;
}
