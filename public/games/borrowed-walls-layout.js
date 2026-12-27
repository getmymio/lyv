// All coordinates use native stream pixels. The portrait road turns through
// the valley instead of cropping either estate out of the landscape.
export const houses=['hart','fox','boar'];
export const colors={hart:'#8ed9ff',fox:'#ff8771',boar:'#ffcf67'};
export const cloth={hart:'#1c577b',fox:'#922f2d',boar:'#a67319'};
export const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
export const title=s=>s[0].toUpperCase()+s.slice(1);
const posts={
  wide:{keep:[977,270,948,422],abbey:[388,519,411,694],ford:[1545,498,1480,677]},
  tall:{keep:[568,385,584,598],abbey:[258,847,354,1040],ford:[742,1262,559,1475]}
};
function formation(site,group,tall){
  // A political defection changes the heraldry on the same horse. Only
  // another order to ride can transfer that horse to a different estate.
  const n=group.length, maxW=tall?625:573, maxH=tall?300:276;
  const cols=Math.min(n,Math.max(1,Math.ceil(Math.sqrt(n*1.52))));
  const rows=Math.ceil(n/cols);
  const dx=Math.min(tall?140:124,maxW/cols),dy=Math.min(tall?104:96,maxH/rows);
  const scale=Math.min(tall?1.23:1.1,dx/90,dy/79);
  const firstY=Math.max(site.y-(rows-1)*dy*.5+25*scale,site.ly+(tall?39:33)+60*scale+33);
  for(const [i,p] of group.entries()){
    const row=Math.floor(i/cols),length=Math.min(cols,n-row*cols);
    p.x=site.x+((i%cols)-(length-1)*.5)*dx;
    p.y=firstY+row*dy;
    p.scale=scale;
    p.width=dx;
    p.names=n<=12;
  }
}
export function layoutWalls(w,width=1920,height=1080){
  const tall=height>width;
  const seats=w.seats.filter(a=>!a.parked).map(seat=>({n:seat.n,seat}));
  const anchors=posts[tall?'tall':'wide'];
  const sites=Object.keys(anchors).map(id=>{
    const [lx,ly,x,y]=anchors[id],site={id,lx,ly,x,y,...w.sites.find(s=>s.id===id)};
    formation(site,seats.filter(p=>p.seat.site===id),tall);
    return site;
  });
  return {width,height,tall,sites,seats,anchors};
}

export function riderAt(map,p,t){
  const {seat:s,x,y}=p;
  const travel=s.from&&s.from!==s.site&&s.arriveAt>t&&s.arriveAt>s.departAt;
  if(!travel)return {...p,dir:x<map.width/2?1:-1,riding:false};
  const [,,ox,oy]=map.anchors[s.from];
  const u=clamp((t-s.departAt)/(s.arriveAt-s.departAt)),v=1-u;
  // Riders fan out on either side of the road. The control point pulls
  // journeys onto the crossroads, keeping them on this bank of the river.
  const spread=map.seats.length>36?2.4:1;
  const dx=(s.n*37%109-54)*spread*Math.sin(Math.PI*u);
  const dy=(s.n*53%127-63)*spread*Math.sin(Math.PI*u);
  const cx=map.width*.49+dx*1.5,cy=map.height*(map.tall?.527:.55);
  return {...p,x:ox*v*v+cx*2*u*v+x*u*u,y:oy*v*v+(cy+dy)*2*u*v+y*u*u,
    scale:Math.max(p.scale,.81),riding:true,dir:(cx-ox)*v+(x-cx)*u>0?1:-1};
}
export function planWalls(atlas,scene){
  const {w,portrait}=scene.viewport,width=portrait?1080:1920,k=w/width;
  atlas.ground('city','#889975','#292a22');
  const map=layoutWalls(scene.walls,width,portrait?1920:1080);
  for(const p of map.seats){
    const r=riderAt(map,p,scene.walls.t);
    atlas.actor(r.n,r.x*k,r.y*k,14*k,colors[r.seat.house]);
  }
}
