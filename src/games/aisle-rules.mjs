// Durations are integer branch milliseconds. The room owns the 800 ms input budget.
export const rules=Object.freeze({
  shift:360000, welcome:5000, pace:0.8, active:60000, smoothing:30000, intake:315000,
  pulse:25000, pulses:12, forecast:25000, doors:345000, patience:35000,
  receive:5000, check:9000, lift:8000, shelf:5000, prep:3000, prepSave:2000,
  wait:6000, short:7000, long:17000, wheels:3000, blocked:5, open:2, protect:4,
  single:2000, trolley:14000, selfSingle:6000, selfTrolley:22000, bag:2000, scan:2000,
  cost:200, price:300, deal:200, salvage:100, rent:600, service:75, minimum:5, laneSize:7,
  cold:22000, offer:30000, mystery:35000, grace:40000, fix:5000, extra:3000,
  ticket:25000, take:30000, perk:3, strikes:2, cap:99
});
export const depts=['1','3','4','5'];
export const docks=['A','B','C'];
export const routine=['cover','dock','lift','till','stock'];
const syntax={
  cover:/^$/,dock:/^(?:[abc](?: check)?)?$/,lift:/^(?:[abc](?: cold)?)?$/,
  stock:/^(?:[1345](?: long)?)?$/,till:/^(?:[12](?: (?:express|big))?)?$/,
  deal:/^[1345]$/,count:/^[1345]$/,watch:/^[1345]$/,verify:/^k\d{1,6}$/,
  label:/^[1345]$/,trace:/^[abc]$/,clear:/^e$/,perk:/^(?:eye|scan|wheels)$/,
  rush:/^r\d{1,10}$/,drop:/^r\d{1,10}$/
};
export const verbs=[...Object.keys(syntax),'me','help'];
export function parseOrder(text){
  const [command,...args]=text.trim().toLowerCase().split(/\s+/);
  const verb=command.slice(1);
  if(command[0]!=='!'||!Object.hasOwn(syntax,verb)||!syntax[verb].test(args.join(' ')))return null;
  return {verb,target:args[0]?.toUpperCase(),mode:args[1],text:[command,...args].join(' ')};
}
export function batchSize(s,n,pulse){
  if(!n)return 0;
  if(n<=2)return Number([1,5,8,12].includes(pulse));
  s.carry+=n;
  const count=Math.floor(s.carry/6);
  s.carry%=6;
  return count;
}
