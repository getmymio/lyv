// Coordinates describe footprints on the ground. Only the 3D stage projects
// height, so the same layouts work in the fallback and the broadcast camera.
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const tau=Math.PI*2;
const brass='#efb44d',cream='#fff0bf',snow='#e3f1ff',wood='#84472e',dark='#402d34',mint='#8bffca',water='#38accd',red='#e6544e';
const hues=['#ff8659','#51c8c4','#f7c350','#c088f1','#79ca56','#66aaf7'];
const tint=n=>hues[n%hues.length];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const fmt=n=>Math.round(n*10)/10;
function people(s){
  const roster=new Map(s.seats.map(u=>[u.number,u]));
  return (s.crew?.length?s.crew:seq(7,i=>({number:i+1,placeholder:true}))).map(p=>{
    const u=roster.get(p.number);
    return u||{number:p.number,placeholder:p.placeholder,last:-1,level:1,role:(p.number-1)%2};
  });
}
function actor(a,u,x,y,k,c,hat,z=0){
  if(!u.placeholder)a.actor(u.number,x,y,k,c,hat,z);
}
function label(a,s,x,y,str,color=cream){
  a.label(x,y,str,color,s.viewport.portrait?20:16);
}
function track(a,points,width,c,z=0){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i];
    a.line(x,y,u,v,width,c,z,1.7);
  }
}
function boxes(a,x,y,count,k,z=0){
  for(let j=0;j<Math.min(count,5);j++){
    const row=Math.floor(j/2);
    a.prop('crate',x+(j%2-.5)*17*k,y,.36*k,j%2?brass:wood,z+row*13*k);
  }
}
function grove(a,x,y,k,fruit,n){
  a.cyl(x,y,4*k,29*k,wood,1,7,2*k);
  for(let j=0;j<4;j++){
    const angle=j*2.2;
    a.ball(x+Math.cos(angle)*9*k,y+Math.sin(angle)*8*k,14*k,
      ['#49883a','#7eae38','#95c43d','#b6d34a'][j],(26+j*4)*k);
  }
  for(let j=0;j<Math.min(5,n);j++)a.ball(x+Math.sin(j*4.6)*15*k,y+10*k,4.7*k,fruit,(25+j*4)*k);
}
function lights(a,x,y,k,color,z=0){
  a.cyl(x,y,2.5*k,48*k,wood,z);
  a.cyl(x,y,8*k,14*k,color,z+39*k,6);
  a.cyl(x,y,12*k,8*k,dark,z+53*k,6,2*k);
  a.glow(x,y,26*k,color,z+48*k);
}
function visitor(a,x,y,k,c,z){
  a.ball(x,y,12*k,c,z+10*k,.75);
  a.ball(x+7*k,y+4*k,9*k,c,z+20*k);
  for(const d of [-1,1]){
    a.ball(x+(7+d*5)*k,y+4*k,3.3*k,c,z+27*k,1.9);
    a.ball(x+(7+d*4)*k,y+11*k,1.6*k,dark,z+23*k);
  }
  a.ball(x-12*k,y-3*k,7*k,cream,z+15*k);
}

function parcelBike(a,x,y,k,color,z){
  a.box(x,y,28*k,12*k,6*k,'#734145',z+9*k);
  for(const d of [-1,1]){
    a.ball(x+d*12*k,y+4*k,7*k,dark,z+6*k);
    a.ball(x+d*12*k,y+8*k,4*k,brass,z+6*k);
  }
  a.box(x,y,22*k,14*k,17*k,color,z+14*k);
  a.box(x,y,5*k,16*k,19*k,cream,z+14*k);
  a.box(x+17*k,y,3*k,5*k,22*k,wood,z+10*k);
}

function wagon(a,x,y,k,n,z=4){
  a.box(x,y,39*k,26*k,14*k,'#a46136',z+8*k);
  for(const d of [-1,1]){
    a.box(x,y+d*13*k,41*k,3*k,9*k,wood,z+18*k);
    a.ball(x+d*13*k,y+13*k,8*k,dark,z+9*k);
    a.ball(x+d*13*k,y+18*k,5*k,brass,z+9*k);
  }
  for(let j=0;j<Math.min(n,6);j++){
    const tx=x+(j%3-1)*12*k,ty=y+(j<3?-5:5)*k;
    a.ball(tx,ty,6*k,'#f7c05a',z+24*k,1.38);
    a.cyl(tx,ty,3*k,4*k,cream,z+31*k,6);
  }
}

function gondola(a,x,y,k,n,color){
  a.box(x,y,43*k,23*k,13*k,'#874b31',4);
  a.box(x,y,46*k,25*k,4*k,brass,14);
  for(const d of [-1,1])a.cyl(x+d*19*k,y,1.4*k,54*k,brass,4,6);
  a.box(x,y,42*k,5*k,4*k,wood,4+53*k);
  a.ball(x,y,6*k,brass,4+57*k);
  for(let j=0;j<n;j++)a.ball(x+(j%2*9+6)*k,y+(j<2?-6:6)*k,5*k,cream,21,1.34);
  lights(a,x+20*k,y+7*k,.47*k,color,14);
}

function press(a,x,y,k,c){
  a.cyl(x,y,48*k,7*k,'#896548',3,12);
  a.cyl(x,y,41*k,39*k,wood,7*k,16);
  a.cyl(x,y,45*k,7*k,brass,27*k,16);
  a.cyl(x,y,39*k,3*k,c,46*k,16);
  for(const d of [-1,1]){
    a.box(x+d*44*k,y,8*k,11*k,83*k,wood);
    a.prop('barrel',x+d*83*k,y+8*k,.9*k,brass);
  }
  a.box(x,y,101*k,12*k,11*k,wood,83*k);
  a.cyl(x,y,6*k,65*k,'#484045',52*k);
  a.cyl(x,y,28*k,9*k,'#c07d42',52*k);
  a.box(x,y,71*k,7*k,6*k,brass,112*k,.58);
}

function scale(a,x,y,k){
  a.cyl(x,y,16*k,5*k,brass,2);
  a.cyl(x,y,3*k,57*k,brass,4);
  a.box(x,y,79*k,5*k,6*k,brass,50*k);
  for(const d of [-1,1]){
    a.cyl(x+d*33*k,y,1.5*k,25*k,brass,26*k);
    a.cyl(x+d*33*k,y,7*k,6*k,brass,22*k,9,17*k);
  }
}

function locomotive(a,x,y,k){
  const steel='#393a4c',copper='#c97c36';
  a.box(x,y,120*k,56*k,9*k,red,11);
  for(const i of [-2,-1,0,1,2]){
    a.ball(x+i*24*k,y+26*k,12*k,steel,12*k);
    a.ball(x+i*24*k,y+33*k,8*k,copper,12*k);
  }
  a.box(x-5*k,y+38*k,99*k,3*k,4*k,cream,10*k);
  a.box(x-28*k,y,51*k,41*k,33*k,steel,20*k);
  for(const d of [-1,1])a.box(x+(-29+d*13)*k,y,6*k,44*k,36*k,brass,18*k);
  a.cyl(x-41*k,y,10*k,24*k,steel,54*k,12,15*k);
  a.cyl(x-41*k,y,17*k,6*k,copper,78*k);
  for(let j=0;j<5;j++)a.ball(x+(-44+j*j*2.75)*k,y-4*k,(9+j*2.3)*k,j%2?'#ced3ce':'#f2f0d5',(91+j*12)*k,.83);
  a.box(x+27*k,y,47*k,45*k,59*k,'#287567',19*k);
  a.box(x+27*k,y,30*k,47*k,25*k,cream,42*k);
  a.box(x+27*k,y,5*k,49*k,28*k,copper,42*k);
  a.box(x+27*k,y,59*k,53*k,9*k,red,76*k);
  a.ball(x-57*k,y,10*k,cream,41*k);a.glow(x-59*k,y,38*k,brass,42*k);
}
function carriage(a,x,y,k,u,col){
  a.box(x,y,63*k,36*k,14*k,'#572f29',8);
  for(const d of [-1,1]){
    a.ball(x+d*19*k,y+18*k,7*k,dark,8);
    a.ball(x+d*19*k,y+22*k,4*k,brass,8);
    a.box(x,y+d*15*k,64*k,4*k,8*k,col,8+12*k);
  }
  a.box(x,y,57*k,26*k,3*k,'#c88949',8+14*k);
  const cx=x+15*k,car=u.car??u.number%4,z=8+17*k;
  if(car===0){
    a.cyl(cx,y,10*k,21*k,'#4a4658',z);
    a.cyl(cx,y,13*k,5*k,brass,z+20*k);
    if(u.heat)a.glow(cx,y,30*k,brass,z+25*k);
  }
  if(car===1){
    a.cyl(cx,y,9*k,15*k,dark,z,9,13*k);
    a.cyl(cx,y,11*k,2*k,'#f2963e',z+15*k);
    a.ball(cx+4*k,y,4*k,'#86c535',z+18*k);
  }
  if(car===2){
    a.box(cx,y,21*k,20*k,18*k,cream,z);
    a.box(cx,y,14*k,5*k,3*k,red,z+18*k);
    a.box(cx,y,5*k,14*k,3*k,red,z+18*k);
  }
  if(car===3)a.prop('forge',cx,y,.45*k,brass,z);
  for(let j=0;j<(u.heat??3);j++)a.box(x+(j-3)*7*k,y+16*k,5*k,3*k,4*k,brass,z+2*k);
  actor(a,u,x-12*k,y+4*k,k,col,u.role?'worker':'miner',z);
}

function insect(a,x,y,k,color,beetle,z=3){
  a.ball(x-7*k,y,8*k,color,z+6*k,beetle?1.17:.85);
  a.ball(x+4*k,y,6*k,color,z+5*k);
  a.ball(x+12*k,y,5*k,color,z+6*k);
  for(const d of [-1,1]){
    a.ball(x+14*k,y+d*3*k,1.65*k,cream,z+9*k);
    a.line(x+14*k,y+d*2*k,x+22*k,y+d*9*k,1.4*k,dark,z+8*k);
    for(let j=0;j<3;j++)a.line(x+(j-1)*7*k,y,x+(j-1)*11*k,y+d*11*k,2*k,dark,z+3*k);
  }
  if(beetle)a.box(x-8*k,y,12*k,2*k,2*k,brass,z+15*k);
}
function mushroom(a,x,y,k,c){
  a.cyl(x,y,6*k,28*k,'#ecdfaf',2,8,5*k);
  a.ball(x,y,19*k,c,28*k,.66);
  for(let j=0;j<5;j++)a.ball(x+Math.sin(j*3.75)*12*k,y+Math.cos(j*3.75)*11*k,4*k,cream,37*k,.59);
}

function truckModel(a,x,y,k,u,color){
  const roof=u.role?brass:cream;
  a.box(x,y,52*k,26*k,12*k,dark,4+5*k);
  a.box(x-17*k,y,20*k,25*k,18*k,color,4+14*k);
  a.box(x-17*k,y,17*k,27*k,8*k,'#7ac4de',4+22*k);
  a.box(x+9*k,y,36*k,26*k,23*k,color,4+15*k);
  a.box(x+9*k,y+12*k,30*k,6*k,11*k,dark,4+22*k);
  for(let j=0;j<5;j++)a.box(x+(-7+j*8)*k,y+5*k,8*k,37*k,4*k,j%2?roof:color,4+38*k);
  for(const d of [-1,1]){
    a.ball(x+d*16*k,y+14*k,7*k,dark,4+9*k);
    a.ball(x+d*16*k,y+20*k,4*k,'#b39aa2',4+9*k);
  }
  for(let j=0;j<Math.min(5,u.fans);j++)a.ball(x+(j-2)*6*k,y+1*k,3*k,brass,4+46*k);
  if(u.stock===0)a.ring(x,y,29*k,red,5);
}
function dish(a,x,y,k,n){
  a.cyl(x,y,32*k,5*k,cream,4);
  if(n===0){
    a.ball(x,y,25*k,'#f1b83a',27*k,.73);
    a.box(x,y,43*k,15*k,7*k,'#71a741',42*k);
    for(let j=0;j<5;j++)a.ball(x+(j-2)*8*k,y,5*k,red,49*k);
  }else if(n===1){
    a.cyl(x,y,14*k,47*k,'#ce8958',8*k,12,21*k);
    a.cyl(x,y,24*k,5*k,cream,54*k);
    a.cyl(x-7*k,y,3*k,29*k,red,59*k);
    for(let j=0;j<5;j++)a.ball(x+(j%3-1)*9*k,y+16*k,4*k,dark,(23+Math.floor(j/3)*11)*k);
  }else{
    a.cyl(x,y,22*k,17*k,'#a5523c',9*k,14,27*k);
    a.cyl(x,y,26*k,7*k,'#9c306b',27*k,14);
    for(let d=-1;d<=1;d++)for(const r of [-1,1])a.box(x+d*9*k,y+d*9*k*r,5*k,42*k,4*k,brass,34*k,r*Math.PI/4);
  }
}

// Match each gameplay zone to its landmark in the painted environments.
// The narrow camera reframes routes around the centre of each illustration.
function terrain(a,series,panel,material,tone){
  a.ground(material,tone);
  a.backdrop('districts'+series,2,2,panel);
}
// Area-uniform spiral seating avoids lining every role up shoulder to shoulder.
function cluster(list,x,y,rx,ry,offset,place){
  const n=list.length;
  const k=Math.min(1.45,Math.sqrt(rx*ry/n)/34);
  list.forEach((u,j)=>{
    const t=offset+j*2.39996,r=n===1?0:Math.sqrt((j+.36)/n);
    place(u,x+Math.cos(t)*rx*r,y+Math.sin(t)*ry*r,k,j);
  });
}
function curve(points,t){
  const i=Math.min(points.length-2,Math.floor(t*(points.length-1)));
  const f=t*(points.length-1)-i;
  return points[i].map((v,d)=>v+f*(points[i+1][d]-v));
}
function garland(a,points,c,n=15){
  track(a,points,1.65,'#594049',12);
  for(let i=0;i<=n;i++){
    const [x,y]=curve(points,i/n);
    a.ball(x,y,3,c,13);
    a.glow(x,y,12,c,15);
  }
}
function habitat(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  terrain(a,1,0,'grass','#78a74c');
  const clearings=v?[[.32,.75,.267,.125],[.39,.28,.292,.14],[.691,.518,.24,.106]]:
    [[.291,.603,.178,.21],[.511,.292,.191,.153],[.746,.639,.176,.221]];
  const leaf=['#d6fb97','#89eacf','#f3b573'];
  clearings.forEach(([cx,cy,rx,ry],i)=>{
    const list=crew.filter(u=>(u.district??(u.number-1)%3)===i),x=cx*w,y=cy*h;
    const place=['Brook','Hill','Grove'][i];
    const level=leaf[i];
    label(a,s,x,y-ry*h-17,place+' · '+s.tracks[i].join(' · '),cream);
    const sign=i===0?-1:1;
    a.prop(['well','tent','tree'][i],x+sign*rx*w*.76,y+ry*h*.74,1.08,level);
    cluster(list,x,y,rx*w,ry*h,.49+i,(u,xx,yy,k,j)=>{
      const touched=u.season===Math.floor((s.day-1)/4);
      const items=touched?u.plot:u.placeholder?[j%4,(j+1)%4]:[];
      // All three ingredients remain visible when the habitat attracts a visitor.
      for(let m=0;m<3;m++){
        const ox=xx+(m*.95-.95)*18*k,oy=yy+(m===1?-16:-4)*k;
        const item=items[m];
        if(item===0){
          a.prop('rock',ox,oy,.53*k,wood,1);
          a.box(ox,oy,22*k,10*k,9*k,wood,7*k,.4);
          a.ball(ox-8*k,oy+4*k,5*k,'#bd935f',11*k);
        }else if(item===1)a.prop('crop',ox,oy,.7*k,'#34a756');
        else if(item===2){
          a.cyl(ox,oy,14*k,2,'#9cc98c',1,10);
          a.cyl(ox,oy,11*k,2,water,3);
          a.ball(ox+3*k,oy-2*k,3*k,snow,5,.25);
        }else if(item===3)grove(a,ox,oy,.5*k,'#e54167',4);
        else a.ball(ox,oy,3.5*k,level,4,.6);
      }
      if(u.friend||u.placeholder){
        visitor(a,xx+13*k,yy+8*k,.85*k,level,4);
        a.glow(xx+13*k,yy+8*k,20*k,brass,18);
      }
      actor(a,u,xx-9*k,yy+15*k,k,u.role?'#63c5e6':'#f09758',u.role?'sailor':'farmer',4);
    });
  });
  label(a,s,w*.5,h*.902,'Notebook · '+(s.book.join(' / ')||'Tracks at the waterline'),mint);
}
function post(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s),bags=['#ff6356','#ffcc40','#58e2ff'];
  terrain(a,1,1,'paving','#e6ba85');
  const places=v?[[.266,.72,.195,.154],[.623,.511,.24,.118],[.395,.249,.29,.123],[.714,.809,.192,.088]]:
    [[.265,.52,.156,.212],[.576,.639,.146,.199],[.795,.318,.151,.156],[.769,.81,.135,.082]];
  const street=['Quay','Square','Loft','Depot'];
  places.forEach(([cx,cy,rx,ry],i)=>{
    const list=crew.filter(u=>(u.address??(u.number-1)%3)===i);
    if(!list.length&&i===3)return;
    const massRecharge=i===3&&list.length>5;
    if(massRecharge){
      cx=v?.56:.653;cy=v?.773:.74;
      rx=v?.338:.205;ry=v?.132:.132;
    }
    const x=w*cx,y=h*cy;
    label(a,s,x,y-ry*h-7,street[i]+(i<3?' · '+s.wishes[i]:' · recharge'),s.festival[i]?mint:cream);
    if(i===3){
      a.prop('market',x+rx*w*.79,y+ry*h*.59,1,red);
      boxes(a,x+rx*w*.74-25,y+ry*h*.58,3,.89);
    }
    if(s.festival[i]){
      const y0=y-ry*h*.77;
      garland(a,[[x-w*rx,y0],[x,y0+18],[x+w*rx,y0]],brass,9);
      for(const sign of [-1,1])a.prop('flag',x+sign*w*rx,y0,1,bags[i]);
    }
    if(i===3&&list.length>15){
      // A mass recharge uses the whole depot yard, before couriers fan out.
      if(list.length===crew.length){
        cluster(list,w*.527,h*.528,w*.364,h*.289,.48,render);
        return;
      }
    }
    cluster(list,x,y,rx*w,ry*h,.542+i,render);
    function render(u,xx,yy,k){
      const c=bags[u.bag??(u.number%3)];
      if(u.role){
        a.prop('ship',xx+14*k,yy-4*k,.53*k,c,3,.21);
        a.box(xx+12*k,yy+1*k,12*k,13*k,9*k,c,14*k);
      }else parcelBike(a,xx+10*k,yy-7*k,k*.9,c,2);
      for(let charge=0;charge<(u.battery??3);charge++)a.box(xx+charge*5*k,yy+14*k,4*k,3*k,3,mint,3);
      actor(a,u,xx-13*k,yy+6*k,k,c,u.role?'sailor':'worker',2);
    }
  });
  bags.forEach((c,i)=>a.label(w/2+(i-1)*(v?220:187),h*.921,['Red · rug','Gold · lamp','Blue · kite'][i],c,v?20:15));
}
function cart(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  terrain(a,1,2,'snow','#c4e2f2');
  const fg=v?.357:.236;
  const sentries=crew.filter(u=>u.last===3);
  const grain=crew.filter(u=>u.last===0);
  const support=s.guard>=.25;
  for(const sign of [-1,1]){
    const i=sign===1?0:1,c=s.threat===i?red:mint;
    const x=w*(.5+sign*fg);
    const path=[[w*(.5+sign*.12),h*.468],[w*(.5+sign*(v?.23:.18)),h*.516],[x,h*.626],[w*(.5+sign*(v?.27:.123)),h*.73],[w*(.5+sign*.069),h*.785]];
    for(let n=0;n<5;n++){
      const [xx,yy]=curve(path,(n+.5)/5);
      a.prop('flag',xx,yy+(n%2?18:-12),.64,c);
      if(i===s.threat)a.glow(xx,yy,19,red,15);
    }
    label(a,s,x-sign*14,h*.386,(i?'West':'East')+(i===s.threat?' · exposed':' · clear'),i===s.threat?'#ff9481':mint);
    const carts=crew.filter(u=>u.last<0?(u.number%2===i):u.road===i);
    const cols=Math.min(carts.length,v?5:6),rows=Math.ceil(carts.length/cols);
    carts.forEach((u,j)=>{
      const row=Math.floor(j/cols),t=(j%cols+.5)/cols;
      const [ax,ay]=curve(path,t);
      const k=Math.min(v?1.23:.94,2.4/rows);
      const xx=Math.min(w-50,Math.max(50,ax+(row-(rows-1)/2)*(v?67:43)*k));
      const yy=Math.min(h-83,ay+(row-(rows-1)/2)*37*k);
      wagon(a,xx+14*k,yy,k,u.load||0);
      actor(a,u,xx-15*k,yy+9*k,k,tint(u.number),u.role?'knight':'farmer',5);
    });
    const millers=grain.filter(u=>u.number%2===i);
    cluster(millers,w*(.5+sign*(v?.25:.32)),h*(v?.84:.784),w*.135,h*.107,i,(u,x,y,k)=>{
      wagon(a,x,y,k*.86,u.load,3);
      actor(a,u,x-17*k,y+11*k,k,tint(u.number),'farmer',3);
    });
  }
  cluster(sentries,w*.5,h*.332,w*(v?.251:.151),h*.127,.34,(u,x,y,k)=>{
    a.prop('cannon',x+14*k,y-6*k,.68*k,'#bf8859',4,-.22);
    actor(a,u,x-15*k,y+9*k,k,tint(u.number),'knight',4);
  });
  a.prop('flag',w*.5,h*.143,1.24,support?mint:red,16);
  boxes(a,w*.5,h*.478,Math.ceil(s.grain),1.02,5);
  label(a,s,w*.5,h*.551,'Patrol '+fmt(s.guard*100)+'% · '+(s.raid?'Raid tonight':'Need 25%'),support?mint:brass);
}
function lift(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  terrain(a,1,3,'earth','#35215c');
  const lantern=s.signal?mint:'#ffba64';
  const byFloor=seq(6,i=>crew.filter(u=>(u.floor??(u.number%6+1))===6-i));
  const band=byFloor.map(g=>Math.max(1,Math.ceil(g.length/(v?8:12))));
  const spacing=(h-(v?234:134))/sum(band);
  let y0=v?141:85;
  byFloor.forEach((g,i)=>{
    const b=6-i,flood=b<=s.fog,col=flood?'#c9adff':lantern;
    const y=y0+spacing*band[i]*.5,sign=i%2?-1:1,mid=w*(.5+.05*sign);
    const half=g.length?w*(g.length>5?.359:.253):w*.177;
    const points=seq(17,j=>[mid+half*(j/8-1),y+Math.sin(j*Math.PI/16)*spacing*.22+sign*(j-8)*spacing*.015]);
    if(g.length){
      track(a,points,5,'#4e3734',2);
      garland(a,points,col,12);
    }
    for(const d of [-1,1]){
      const [x1,y1]=d<0?points[0]:points[16];
      lights(a,x1,y1,.95,col,6);
      if(flood)a.glow(x1,y1,167,'#986cff',26);
    }
    const [u,yy]=points[sign<0?0:16];
    label(a,s,u+sign*37,yy+16,b===6?'Haven':flood?'Fog '+b:'Lift '+b,col);
    g.forEach((unit,j)=>{
      const rows=band[i],cols=Math.ceil(g.length/rows),row=Math.floor(j/cols),width=Math.min(cols,g.length-row*cols);
      const [x,py]=curve(points,(j%cols+.5)/width);
      const cy=py+(row-(rows-1)/2)*spacing;
      const k=Math.min(1.4,half*2/(width*62),spacing/66);
      a.line(x-15*k,cy-68*k,x-15*k,cy,1.8,brass,7);
      a.line(x+15*k,cy-68*k,x+15*k,cy,1.8,brass,7);
      gondola(a,x,cy,k,unit.load??unit.number%3,unit.oil===0?red:col);
      actor(a,unit,x-8*k,cy+3*k,k,unit.oil===0?red:tint(unit.number),unit.role?'sailor':'miner',17);
    });
    y0+=spacing*band[i];
  });
  label(a,s,w/2,v?94:53,'Haven · '+fmt(s.safe)+' / 9 · '+(s.signal?'Beacons lit':'Oil required'),lantern);
}
function orchard(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  terrain(a,2,0,'grass','#a9be61');
  const fruit=['#ff8261','#f9de46','#b58aff'],names=['Peach','Pear','Plum'];
  // The two crop terraces flank the fork in the road below the red barn.
  const pressX=w*(v?.368:.427),pressY=h*.592;
  const tools=[[],[],[]];
  for(const u of crew){
    if(u.last===1)tools[1].push(u);
    else if(u.last===2)tools[2].push(u);
    else tools[0].push(u);
  }
  const places=v?[[.475,.333,.368,.172],[.737,.584,.211,.152],[.486,.813,.357,.124]]:
    [[.242,.483,.2,.27],[.744,.487,.208,.15],[.463,.803,.215,.109]];
  press(a,pressX,pressY,v?1.08:.86,fruit[s.market]);
  label(a,s,pressX,pressY+47,names[s.market]+' market',cream);
  label(a,s,w*.57,h*.173,fmt(s.shipped)+' boxes sent',mint);
  tools.forEach((team,work)=>{
    const [cx,cy,rx,ry]=places[work];
    cluster(team,w*cx,h*cy,w*rx,h*ry,work*.78,(u,x,y,k,j)=>{
      const n=u.crop??j%3,bins=u.bins??[3,1,2,0];
      if(work===0)grove(a,x+10*k,y-3*k,k*.92,fruit[n],bins[0]);
      if(work===1){
        a.box(x+8*k,y,32*k,19*k,11*k,wood,1,.18);
        for(let j=0;j<Math.min(6,bins[2]);j++)a.ball(x+k*(j%3*8),y+(j<3?-5:5)*k,4*k,fruit[n],14*k);
      }
      if(work===2)wagon(a,x+12*k,y,.82*k,bins[3]);
      if(n===s.market)a.ring(x,y,26*k,cream,2);
      if(u.helper>=0||u.placeholder)visitor(a,x-21*k,y-11*k,.69*k,tint(u.helper>=0?u.helper:0),6);
      actor(a,u,x-12*k,y+16*k,k,fruit[n],u.role?'worker':'farmer',4);
    });
  });
}
function merchant(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  a.ground('wood','#502f54');a.backdrop('districts2',2,2,1,v?'transpose':'cover');
  const dangers=['Arrows','Venom','Darkness'],goods=['#80b2ea','#86f994','#ff964e'],tile=goods[s.cave];
  const x=w*.5,y=h*.5;
  // Two-page trading ledger, each figure standing by the object of their order.
  const guilds=[crew.filter(u=>!u.role),crew.filter(u=>u.role)];
  guilds.forEach((group,i)=>{
    const px=v?w*.477:w*(.33+.34*i),py=v?h*(.322+.352*i):h*.534;
    const halfX=w*(v?.284:.151),halfY=h*(v?.145:.212);
    const dir=i?1:-1;
    label(a,s,v?w*.5:px,v?py+dir*halfY*1.17:py-halfY-19,i?'Patrons · lend':'Shopkeepers · sell',i?mint:cream);
    cluster(group,px,py,halfX,halfY,1.7*i,(u,cx,cy,k)=>{
      const stock=u.stock??[2,1,1];
      a.box(cx+7*k,cy,31*k,14*k,8*k,'#724332',3,.04);
      a.box(cx+7*k,cy,34*k,15*k,2*k,brass,3+8*k,.04);
      for(let g=0;g<3;g++){
        const bx=cx+(g*11-3)*k;
        if(stock[g]===0){a.cyl(bx,cy,3.7*k,k,dark,3+11*k);continue;}
        if(g===0){
          a.ball(bx,cy,6.3*k,goods[0],17*k,1.22);
          a.cyl(bx,cy,3.2*k,3*k,brass,23*k);
        }else if(g===1){
          a.ball(bx,cy,5.2*k,goods[1],17*k,1.42);
          a.cyl(bx,cy,2.6*k,6*k,cream,21*k);
        }else a.prop('torch',bx,cy,k*.39,goods[2],12*k);
      }
      if(u.trip)a.prop('chest',cx+19*k,cy-15*k,.54*k,brass,3);
      if(u.relics>0)a.glow(cx,cy,27*k,tile,9);
      actor(a,u,cx-13*k,cy+8*k,k,u.role?'#a173eb':'#247969',u.role?'mage':'miner',5);
    });
  });
  const d=v?145:126;
  scale(a,x,y+4,.91);
  for(let j=0;j<Math.min(9,s.recovered);j++){
    const step=(j-4)*20;
    a.prop('crystal',x+(v?step:0),y+(v?0:step),.34,goods[s.next],13);
  }
  label(a,s,x,v?y-52:y-d,dangers[s.cave]+' · '+s.purse+'g',tile);
  label(a,s,x,v?y+45:y+d*1.46,'Next · '+dangers[s.next],goods[s.next]);
}
// Rotate all the details on a carriage as a single assembly. The track
// tangent is measured on the ground before the camera's foreshortening.
function aligned(a,x,y,r){
  const c=Math.cos(r),s=Math.sin(r),pitch=.766;
  const point=(u,v)=>[x+c*(u-x)-s*(v-y)/pitch,y+s*(u-x)*pitch+c*(v-y)];
  const local={};
  for(const name of ['ball','glow','cyl','ring'])local[name]=(u,v,...args)=>a[name](...point(u,v),...args);
  local.actor=(n,u,v,...args)=>a.actor(n,...point(u,v),...args);
  local.box=(u,v,b,d,h,col,z=0,angle=0)=>a.box(...point(u,v),b,d,h,col,z,angle+r);
  local.prop=(type,u,v,k,col,z=0,angle=0)=>a.prop(type,...point(u,v),k,col,z,angle+r);
  return local;
}
function train(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  terrain(a,3,0,'grass','#718345');
  // A meandering mountain line connects the high station and the valley.
  const anchors=v?[[.423,.12],[.723,.233],[.78,.369],[.49,.475],[.207,.597],[.22,.731],[.503,.866],[.811,.82]]:
    [[.658,.185],[.409,.292],[.224,.423],[.264,.593],[.488,.619],[.674,.456],[.83,.517],[.766,.708],[.548,.842]];
  const points=anchors.map(([x,y])=>[x*w,y*h]);
  const path=[points[0]],dist=[0];
  for(let i=0;i<points.length-1;i++){
    const q0=points[Math.max(i-1,0)],q1=points[i],q2=points[i+1],q3=points[Math.min(points.length-1,i+2)];
    for(let j=1;j<=18;j++){
      const t=j/18,t2=t*t,t3=t2*t;
      const pt=q1.map((n,d)=>.5*((2*n)+(q2[d]-q0[d])*t+(2*q0[d]-5*n+4*q2[d]-q3[d])*t2+(3*n-q0[d]-3*q2[d]+q3[d])*t3));
      const [x,y]=path.at(-1);
      dist.push(dist.at(-1)+Math.hypot(pt[0]-x,(pt[1]-y)/.766));
      path.push(pt);
    }
  }
  const length=dist.at(-1);
  const onRail=d=>{
    const i=Math.max(1,dist.findIndex(l=>l>=Math.min(length,d)));
    const [x,y]=path[i-1],[u,z]=path[i],f=(d-dist[i-1])/(dist[i]-dist[i-1]||1);
    return [x+(u-x)*f,y+(z-y)*f,Math.atan2((z-y)/.766,u-x)];
  };
  const size=Math.min(1.18,length/(crew.length+4)/74);
  const width=Math.min(1.08,Math.max(.65,size));
  const rails=[[],[]];
  for(let j=0;j<length;j+=19*width){
    const [x,y,angle]=onRail(j);
    a.box(x,y,9*width,33*width,4,wood,3,angle);
    for(let i=0;i<2;i++){
      const br=(i*2-1)*13*width;
      rails[i].push([x-br*Math.sin(angle),y+br*Math.cos(angle)*.766]);
    }
  }
  for(const line of rails)track(a,line,3.2*width,'#aaa796',7);
  const start=(.92+.36*Math.sin(s.day*.68))*71*size;
  const [ex,ey,r]=onRail(start);
  locomotive(aligned(a,ex,ey,r),ex,ey,size*.87);
  const paint=['#eda647','#db6047','#44b1b7','#9c80d7'];
  crew.forEach((u,i)=>{
    const [cx,cy,r]=onRail(start+(i+1.49)*74*size);
    const view=aligned(a,cx,cy,r);
    view.box(cx-34*size,cy,12*size,6*size,4*size,u.pipe?brass:dark,12);
    carriage(view,cx,cy,size,u,paint[u.car??i%4]);
  });
  for(let i=0;i<5;i++){
    const x=w*.5+(i-2)*(v?57:46),y=h*.924;
    a.prop('flag',x,y,v?.97:.73,s.visited[i]?mint:s.visited[i]===false?red:cream,2);
  }
  label(a,s,w*.5,v?108:68,s.station+' · '+['Boiler','Kitchen','Clinic','Workshop'][s.request]+' · '+fmt(s.service)+' / 2',paint[s.request]);
}
function trails(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  a.ground('earth','#ae6d47');a.backdrop('districts2',2,2,2);
  const x=w*.469,y=h*.57,danger=s.danger==='Swarm'?6:s.danger==='Beetles'?2:0;
  const markers=v?[[w*.297,h*.19],[w*.691,h*.854]]:[[w*.227,h*.779],[w*.785,h*.241]];
  const routes=v?[[[x,y],[w*.307,h*.44],[w*.562,h*.312],markers[0]],[[x,y],[w*.748,h*.65],[w*.48,h*.751],markers[1]]]:
    [[[x,y],[w*.31,h*.392],[w*.163,h*.567],markers[0]],[[x,y],[w*.631,h*.719],[w*.769,h*.52],markers[1]]];
  for(let i=0;i<2;i++){
    const [tx,ty]=markers[i],mark=s.marks[i];
    if(i){
      a.cyl(tx,ty,46,37,'#613527',2,9,38);
      a.cyl(tx,ty,35,2,'#c79459',39);
      for(let b=9;b<34;b+=11)a.ring(tx,ty,b,wood,41,1);
      mushroom(a,tx-26,ty+25,.98,red);
    }else{
      for(let k=0;k<9;k++)a.ball(tx+Math.cos(k*2.3)*29,ty+Math.sin(k*2.3)*24,19,k%2?'#97b036':'#648b31',14,.77);
    }
    for(let j=3;j<44;j++){
      const [u,b]=curve(routes[i],j/44);
      const px=u+5*Math.sin(j*1.3),py=b+4*Math.cos(j*2.86);
      a.cyl(px,py,1.8+mark*.65,2,mark?mint:'#ddb476',1,8);
      if(mark&&j%2===0)a.glow(px,py,8+mark*4,mint,7);
    }
    label(a,s,tx,ty+(ty<y?-59:56),(i?'Stump':'Moss')+' · '+mark+'/3',mint);
  }
  for(let k=0;k<3;k++)a.cyl(x,y,63-10*k,12,['#6c3826','#92552d','#ab723b'][k],4+k*11,11,54-10*k);
  a.cyl(x,y,24,3,'#2d1a26',39,10);
  for(let k=0;k<Math.min(24,Math.floor(s.bank));k++)a.ball(x+Math.cos(k*2.3)*52,y+Math.sin(k*2.3)*39,4.6,brass,19,1.4);
  for(let i=0;i<danger;i++){
    const phi=i*2.4+.75;
    insect(a,x+Math.cos(phi)*84,y+Math.sin(phi)*64,1.28,'#552c6e',true);
  }
  label(a,s,x,y+83,s.danger+' · '+fmt(s.bank)+' / 49',danger?brass:mint);
  const teams=[[],[]];
  crew.forEach(u=>teams[u.last===0||u.last===1?u.last:Number(teams[1].length<teams[0].length)].push(u));
  teams.forEach((team,zone)=>{
    team.sort((m,n)=>Number(n.last===2)-Number(m.last===2)||m.number-n.number);
    const n=team.length,cols=Math.max(1,Math.min(n,v?7:6)),rows=Math.ceil(n/cols);
    team.forEach((u,i)=>{
      const col=i%cols,row=Math.floor(i/cols),units=Math.min(cols,n-row*cols);
      const [tx,ty]=curve(routes[zone],.167+.729*(col+.5)/units);
      const offset=(row-(rows-1)/2)*Math.min(73,(v?291:198)/rows);
      const xx=tx+(v?offset:offset*.59),yy=ty+(v?.16*offset:offset);
      const k=Math.min(1.16,(v?5:3.9)/rows);
      const c=u.last===2?'#405092':u.last===3?'#edcd87':zone?'#a02d25':'#30202c';
      insect(a,xx+11*k,yy+5*k,k,c,false,7);
      if(u.carry)a.ball(xx+5*k,yy+5*k,8*k,brass,7+18*k);
      for(let j=1;j<(u.workers??1);j++)insect(a,xx-28*k+j*13*k,yy+20*k,.42*k,c,false,4);
      actor(a,u,xx-11*k,yy+4*k,k,zone?'#ff8c46':'#a6eb72',u.role?'knight':'farmer',7);
    });
  });
}
function food(a,s){
  const {w,h,portrait:v}=s.viewport,crew=people(s);
  const paint=['#ff992f','#56ded6','#fe77a0','#9c98af'];
  a.ground('paving','#8e688a');a.backdrop('districts2',2,2,3);
  const x=w*.5,y=h*.518;
  const fleet=crew.slice();
  if(s.rival&&crew.length===1)fleet.push({...s.rival,placeholder:true});
  const best=fleet.slice().sort((u,v)=>v.money-u.money)[0];
  const per=v?24:23;
  const circles=Math.ceil(fleet.length/per);
  const size=Math.min(v?1.5:1.19,2.55/circles);
  const sizes=seq(circles,i=>Math.round(fleet.length*(i+1)/circles)-Math.round(fleet.length*i/circles));
  let cursor=0;
  sizes.forEach((n,i)=>{
    const rx=w*(.338-.207*(i/Math.max(circles-1,1)));
    const ry=h*(.328-.184*(i/Math.max(circles-1,1)));
    const k=Math.min(size,tau*Math.min(rx,ry)/(n*55));
    for(let j=0;j<n;j++){
      const u=fleet[cursor++];
      const theta=tau*(j+.5)/n+(i%2?.24:0);
      const cx=x+Math.cos(theta)*rx,cy=y+Math.sin(theta)*ry;
      const c=paint[u.last<0||u.last==null?j%3:u.last];
      const angle=Math.atan2(Math.cos(theta)*ry/.766,-Math.sin(theta)*rx);
      const local=aligned(a,cx,cy,angle);
      truckModel(local,cx,cy,k,u,c);
      if(u.number===0)label(a,s,cx,cy+41,'Rival · $'+u.money,brass);
      if(u===best&&u.money>0)local.prop('flag',cx+25*k,cy-14*k,k*.77,brass,5);
      actor(a,u,cx-Math.cos(theta)*34*k,cy-Math.sin(theta)*33*k,k,c,'chef',5);
      for(let q=0;q<Math.min(4,u.sales);q++)local.ball(cx+q*7*k,cy+23*k,3*k,cream,10);
    }
  });
  for(let i=0;i<3;i++){
    const cx=x+(i-1)*(v?166:138),cy=h*(v?.095:.095);
    a.label(cx,cy,['Taco','Boba','Pie'][i]+' ×'+s.demand[i],paint[i],v?20:16);
    if(fleet.length<28)dish(a,cx,cy+(v?93:50),v?1.18:.72,i);
  }
  if(best.money!=null)label(a,s,x,h*.915,'Top · $'+best.money,brass);
}
export const scenes={habitat,post,cart,lift,orchard,merchant,train,trails,food};
