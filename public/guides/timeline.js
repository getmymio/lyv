// A seek or a replay reconstructs the same frame without playing earlier events.
export const stepSeconds=6;
const clamp=n=>Math.max(0,Math.min(1,n));
export function ease(t,from,to){
  const u=clamp((t-from)/(to-from));
  return u*u*(3-2*u);
}
export function guideFrame(seconds,count,still=false){
  const time=Math.min(count*stepSeconds,Math.max(0,seconds));
  const step=Math.min(count-1,Math.floor(time/stepSeconds));
  const t=still?1:time/stepSeconds-step;
  return {time,step,t,done:time>=count*stepSeconds,
    enter:ease(t,0,.11),press:ease(t,.35,.39),result:ease(t,.39,.53)};
}
export function shouldIntroduce({mode,seen,automatic,active}){
  return mode==='rehearsal'&&automatic&&!seen&&!active;
}
