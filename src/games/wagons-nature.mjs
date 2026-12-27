// Personal collections follow the wagon, independently of the current passenger.
const supplies={fish:'reed',forage:'berry',plant:'bloom'};
const homes={
  pond:{cost:['reed','bloom'],visitor:'duck'},
  nest:{cost:['reed','berry'],visitor:'pigeon'},
  garden:{cost:['berry','bloom'],visitor:'bee'}
};
export const natureVerbs=[...Object.keys(supplies),'build'];
export const emptyNature=()=>({action:null,start:null,due:null,items:[],homes:[],visitors:[],builtAt:null});
export function natureIssue(w,verb,arg){
  if(!w||w.parked)return 'Join a wagon before collecting.';
  const a=w.nature;
  if(a.action)return 'Finish collecting first.';
  if(verb==='build'){
    if(!Object.hasOwn(homes,arg))return 'Choose pond, nest or garden.';
    if(a.homes.includes(arg))return 'This home already has a visitor.';
    if(!homes[arg].cost.every(x=>a.items.includes(x)))return 'Bring '+homes[arg].cost.join(' and ')+'.';
  }else if(a.items.includes(supplies[verb]))return 'Already carrying a '+supplies[verb]+'.';
  return null;
}
export function natureOrders(w,id){
  const out=[];
  for(const home of Object.keys(homes))if(!natureIssue(w,'build',home))out.push('!build '+id+' '+home);
  for(const verb of Object.keys(supplies))if(!natureIssue(w,verb))out.push('!'+verb+' '+id);
  return out;
}
export function beginNature(w,{verb,arg},t){
  const a=w.nature;
  if(verb==='build'){
    const {cost,visitor}=homes[arg];
    a.items=a.items.filter(x=>!cost.includes(x));
    a.homes.push(arg);
    a.visitors.push(visitor);
    a.builtAt=t;
    w.marks++;
    return 'built a '+arg+' for a '+visitor;
  }
  a.action=verb;
  a.start=t;
  a.due=t+6000;
  return 'set off for a '+supplies[verb];
}
export function gather(a){
  const item=supplies[a.action];
  a.items.push(item);
  a.action=a.start=a.due=null;
  return item;
}
