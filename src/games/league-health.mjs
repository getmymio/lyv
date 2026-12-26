// HP follows active humans only. A CPU filling a vacant seat must never
// recursively increase the population, and a corpse must stay at zero.
export function durability(players) {
  const pressure=Math.sqrt(1+Math.max(0,players-2)/10)-1;
  return {
    hero:1+.38*pressure,minion:1+.86*pressure,
    tower:Math.round(330*(1+.64*pressure)),core:Math.round(500*(1+.60*pressure)),
    camp:Math.round(96*(1+1.65*pressure))
  };
}

export const minionHealth=(scale,m)=>Math.round(m.baseHp*scale.minion)+(m.armor||0);

// Keep the underlying fraction across a burst of joins/leaves. Repeated
// rounding of integer HP would slowly heal or damage every unit.
function resize(unit,maxHp) {
  if(unit.maxHp===maxHp)return;
  if(unit.hp!==unit.scaledHp || unit.maxHp!==unit.scaledMax)
    unit.healthFraction=unit.hp/unit.maxHp;
  unit.hp=unit.scaledHp=unit.hp ? Math.max(1,Math.round(unit.healthFraction*maxHp)) : 0;
  unit.maxHp=unit.scaledMax=maxHp;
}

export function scaleBattlefield(s,health) {
  s.scale=durability(s.active[0]+s.active[1]);
  for(const h of [...s.people.values(),...s.bots])resize(h,health(s,h.role,h.level));
  for(const m of s.minions)resize(m,minionHealth(s.scale,m));
  for(const c of s.camps)resize(c,s.scale.camp);
  for(const t of s.towers)resize(t,s.scale.tower);
  for(const [team,core] of s.coreBars.entries()){
    core.hp=s.cores[team];
    resize(core,s.scale.core);
    s.cores[team]=core.hp;
  }
}
