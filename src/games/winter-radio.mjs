// A single public bulletin per situation. Generate from the newest shared
// snapshot only when the chat budget permits it. No player data is needed.
export function winterBulletin(v,end,seen){
  if(!v.started)return;
  const issue=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return issue('end',end==='won'?
    'Dawn over Forest Village! Three storms survived. '+v.rescued+' rescued.':
    'The watch has fallen. Next time, pair !mine with !stoke and !hunt with !cook.');
  const key=v.night+'-';
  if(v.elapsed<15000)return issue('start','Forest Village · Survive three storms. !mine supplies !stoke. !hunt supplies !cook. Jobs repeat every 6s. Check !winter.');
  const fuel=v.coal||v.wood>=2;
  const candidates=[
    v.heat<28&&issue(key+'cold',fuel?'Heat is low. Send !stoke to work the furnace.':'The hearth needs fuel. Send !mine or !fell.'),
    v.food<28&&issue(key+'meals',v.meat?'Food is low. Send !cook to serve hot meals.':'The kitchen is empty. Hunters needed at the lake. Send !hunt.'),
    v.rescueReady&&v.rescueLeft>9000&&issue(key+'rescue','A flare beyond the pass! '+v.stranded+' stranded. Send !rescue to join the search before dawn.'),
    v.storm&&issue(key+'storm','Blizzard '+v.night+'/3 · '+v.temperature+'°C. !rest at the lodge or !tend the coldest worker.'),
    v.night>1&&!v.storm&&v.nextIn>32000&&issue(key+'day','Day '+v.night+' · '+v.rescued+' rescued. Gather timber with !fell and reinforce the lodge with !build walls.')
  ];
  return candidates.find(Boolean);
}
