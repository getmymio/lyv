// Only prompt the channel for significant, currently actionable milestones.
export function leagueBulletin(v,end,seen){
  if(!v.started)return;
  const issue=(id,text)=>seen.has(id)?null:{id,text};
  const team=['Ruby','Azure'];
  if(end)return issue('end',(team[v.winner]?team[v.winner]+' wins!':'A draw!')+' Hero kills '+v.kills.join(' to ')+'.'+
    (v.heroes.filter(h=>!h.bot).length>1?' Honor another player with !honor #number or !honor @name in the next 45s.':''));
  if(v.remaining<=30000)return issue('final','Last push! Protect your minions and !siege. At time, core health wins, then tower health and hero kills.');
  if(v.elapsed<12000)return issue('ready','The League of Chatters · !push to advance, !cut to duel or !hunt for XP. Unlock !skill at level 2, !dash at 3 and !ult at 4.');
  const breach=v.towers.find(t=>!t.hp&&!seen.has('broken'+t.team));
  if(breach)return issue('broken'+breach.team,team[breach.team]+' lost the '+['top','mid','bot'][breach.lane]+' tower! !gank '+['top','mid','bot'][breach.lane]+' to join that fight. Escort a wave for !siege.');
  const level=Math.max(0,...v.heroes.filter(h=>!h.bot).map(h=>h.level));
  if(level>=5&&!seen.has('rally'))return issue('rally','Level 5 unlocks !rally to empower your wave. Earn 40 more XP to use it again.');
  if(level>=4&&!seen.has('ult'))return issue('ult','Level 4 unlocks !ult. Use it in a team fight. Take down leaders together to catch up.');
  if(level>=2)return issue('skill','Level 2 unlocks your class ability with !skill. Fight with allies to earn assists. Type !league for the match report.');
}
