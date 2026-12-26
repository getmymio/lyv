// A static copperplate of the run of show, never an audio meter. Same plan,
// same folds. Reuse its markup when an unrelated chat event updates the desk.
let lastSeed='',lastArt='';
export function showArt(plan){
  const seed=JSON.stringify([plan?.name,plan?.cues.map(c=>[c.title,c.seconds])]);
  if(lastSeed===seed)return lastArt;
  let hash=2166136261;
  for(let i=0;i<seed.length;i++)hash=Math.imul(hash^seed.charCodeAt(i),16777619);
  const roll=()=>((hash=(Math.imul(hash,1664525)+1013904223)>>>0)/4294967296);
  const tilt=roll()-.5,phase=roll()*2.1,fold=roll()*1.5;
  const hinge=262+tilt*112,twist=roll()>.5?1:-1;
  const rise=35+roll()*57;
  const sheets=[];
  for(let layer=0;layer<2;layer++){
    const paths=[];
    for(let i=0;i<38;i++){
      const t=i/37;
      // Mirror the control handles through the hinge. The two families
      // remain tangent there, even when the plan reverses the twist.
      const wave=Math.sin(t*3.2+phase),crest=Math.sin(fold+t*2.9);
      const center=layer?118+twist*(74*t-42)+43*wave:112+rise*(crest-.35);
      const slope=layer?128*t-60+48*tilt:68*wave-26;
      const x=hinge+30*wave;
      const p=[0,148+(layer?1:-1)*42*crest,86,165+54*wave,
        x-85,center+slope,x,center,x+85,center-slope,
        448+32*crest,layer?24+215*t:163-155*wave,
        566,layer?32+109*t:92+89*Math.cos(t*2.7+fold)
      ].map(v=>Math.round(v*10)/10);
      paths.push(`M${p[0]} ${p[1]}C${p.slice(2,8).join(' ')}C${p.slice(8).join(' ')}`);
    }
    sheets.push(`<path d="${paths.join('')}"/>`);
  }
  lastSeed=seed;
  lastArt=`<svg class="show-art" viewBox="0 0 550 240" preserveAspectRatio="none" fill="none" aria-hidden="true">${sheets.join('')}</svg>`;
  return lastArt;
}
