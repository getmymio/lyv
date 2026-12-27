// Stable ids are part of the round snapshot. The desk, demo and engine share this roster.
export const alternateCost=60;
export const champions=Object.freeze([
  Object.freeze({
    id:'jinra',name:'Jinra',arena:'Hollow Bell',signature:'Bell Palm',tint:'#ffd38c',
    alternate:'Thunder Heel',alternateEffect:'Stomp low and mid on both sides. The echo stops one high shot.',
    lore:'A temple bell cracked under Jinra’s hand. He learned to throw its echo.',
    effect:'Stop mid and high shots on both sides.'
  }),
  Object.freeze({
    id:'vey',name:'Vey',arena:'Jade Abyss',signature:'Ghost Step',tint:'#7ffac2',
    alternate:'Dusk Reversal',alternateEffect:'Turn and strike at any height. Your shadow guards the old side once.',
    lore:'Vey learned to slip between shadows hunting by the light of the Abyss.',
    effect:'Blink forward and strike at any height. A quick dash can evade a shot.'
  }),
  Object.freeze({
    id:'brann',name:'Brann',arena:'The Red Quarry',signature:'Quarry Break',tint:'#ffab58',
    alternate:'Chain Haul',alternateEffect:'Hook cannon shots on both sides at any height. Slings slip through.',
    lore:'Brann split the quarry floor to free the prisoners chained beneath it.',
    effect:'Slam both sides low and mid. Clean counterthrows restore stamina.'
  }),
  Object.freeze({
    id:'sova',name:'Soryn',arena:'The White Exile',signature:'Frost Veil',tint:'#a8eaff',
    alternate:'Rime Spear',alternateEffect:'Thrust forward at any range. The returning shard stops one shot on either side.',
    lore:'Soryn spent his exile standing still in a blizzard until the ice obeyed him.',
    effect:'Parry in front to recover stamina and shield your back for one shot.'
  }),
  Object.freeze({
    id:'raze',name:'Razek',arena:'Furnace of Ash',signature:'Cinder Wheel',tint:'#ff743d',
    alternate:'Slag Trail',alternateEffect:'Burn low shots on both sides for almost a second.',
    lore:'The forge burned Razek down to a coal. Every turn of his fists feeds the flame.',
    effect:'Spin through mid and high attacks and call down a delayed meteor.'
  }),
  Object.freeze({
    id:'varro',name:'Varro',arena:'Crimson Reliquary',signature:'Blood Pact',tint:'#f87784',
    alternate:'Crimson Orbit',alternateEffect:'Spin through high and mid shots on both sides. Each hit restores 12 stamina.',
    lore:'Varro swore the reliquary would give back every breath his rivals stole.',
    effect:'Counter any height in front. Counters and heavy hits restore stamina.'
  }),
  Object.freeze({
    id:'silt',name:'Silt',arena:'The Drowned Sun',signature:'Riptide Rend',tint:'#fbe476',
    alternate:'Sun Snare',alternateEffect:'Bite high on both sides. Start with a streak of two to catch mid shots too.',
    lore:'Silt learned to bite twice in the foaming rapids below the drowned court.',
    effect:'Dash into low and mid shots. A streak of two earns a second bite.'
  }),
  Object.freeze({
    id:'morrow',name:'Morrow',arena:'Wolfpine Pass',signature:'Moon Hunt',tint:'#bed2ff',
    alternate:'Pack Howl',alternateEffect:'Stop the next two incoming shots at any height from either side.',
    lore:'Morrow hears the nearest heartbeat through the storm at Wolfpine Pass.',
    effect:'Lunge toward the next attacker. Land the pounce or rush to regain stamina.'
  }),
  Object.freeze({
    id:'orrin',name:'Orrin',arena:'The Iron Verdict',signature:'Execution Arc',tint:'#edca89',
    alternate:'Last Appeal',alternateEffect:'Time a two-handed axe strike to stop every shot on both sides for a third of a second.',
    lore:'Orrin laid down the headsman’s hood but kept his axe to defend the condemned.',
    effect:'Chop at any height in front. Chain a hit or score a knockout to reclaim 15 meter.'
  })
]);
export const championFor=id=>champions.find(c=>c.id===id)??champions[0];
