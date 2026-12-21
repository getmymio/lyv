// Shared timing in seconds, driven by the same clock as the bridge replay.
// Injury and support come from the server's simultaneous resolution.
export const contact=1.84;
export function combatBeats(elapsed,order){
 const smooth=(a,b)=>{
   const t=Math.max(0,Math.min(1,(elapsed-a)/(b-a)));
   return t*t*(3-2*t);
 };
 const pulse=(a,b,c)=>smooth(a,b)*(1-smooth(b,c));
 const harmed=order&&order.afterHp<order.hp;
 return {
   windup:order?pulse(.83,1.17,1.42):0,
   contact:elapsed>=contact,
   flinch:harmed?pulse(contact,1.945,2.23):0,
   fall:order?.ko?smooth(1.97,2.26):0,
   release:order?pulse(1.18,1.49,1.93):0,
   returning:pulse(.02,.21,.7)
 };
}

const healthColor=(n,cap)=>n<=1?'#ff615c':n<=cap*.5?'#ffd05a':'#83f59a';
// Compact segmented bars stay attached to the player's number while moving.
// The fallback shows the resolved value when no animation can be played.
export function vitals(x,y,k,meta){
 const {hp,maxHp,recovering,order}=meta;
 if(!maxHp||hp==null)return '';
 const w=Math.round(Math.max(24,k*.75)),height=k>=50?6:4.5;
 const left=x-w/2,top=y+k*.12;
 const row=(n)=>Array.from({length:maxHp},(_,i)=>
   `<rect x="${(i*w/maxHp).toFixed(1)}" width="${(w/maxHp-1).toFixed(1)}" height="${height}" rx=".65" fill="${i<n?healthColor(n,maxHp):'#484050'}"/>`).join('');
 const end=order?.afterHp??hp,delta=end-hp;
 const reaction=order?.ko?'KO':delta>0?'+'+delta:delta<0?'−'+Math.abs(delta):'';
 const tone=order?.ko?'#ffdf88':delta>0?'#84ffc6':'#fff3e6';
 const mark=recovering?`<path d="M-7 -3 L-3 2 L-7 7 L-11 2Z" fill="#ffa657" stroke="#211614"/>`:'';
 return `<g transform="translate(${left} ${top})"><rect x="-1.5" y="-1.4" width="${w+2}" height="${height+2.8}" rx="2" fill="#071521"/>${mark}`+
   (delta?`<g data-before-hit="" visibility="hidden">${row(hp)}</g><g data-after-hit="">${row(end)}</g>`:row(hp))+
   (reaction?`<g data-reaction=""><text x="${w*.5}" y="${-k*.4}" fill="${tone}" font-size="${k*.44}" font-family="Segoe UI,sans-serif" font-weight="900" stroke="${delta>0?'#074330':'#421522'}" paint-order="stroke" stroke-width="3.5" text-anchor="middle">${reaction}</text></g>`:'')+
   '</g>';
}
