// Cargo is drawn on each deck. The berth includes the actual seal and
// customs readings, so a player can rule directly from the broadcast.
const gold='#ffcf79',ice='#73edff',mint='#83f6ba',cream='#fff0cf';
const span=n=>Array.from({length:n},(_,i)=>i);
const inks={Ash:'#fff3dc',Bay:'#7adeed',Elm:'#b8e66b'};
const verdict=d=>d.correct==null?null:d.correct?mint:'#ff7973';
const runs=clue=>clue.replaceAll(' ','·');
function tug(a,x,y,k,p,n){
 const hull=['#246a76','#974338','#244767','#69465a'][n%4];
 const stripe=inks[p.seal];
 const board=(u,v,b,d,l,c,z)=>a.box(x+u*k,y+v*k,b*k,d*k,l*k,c,z*k);
 const pipe=(u,v,r,l,c,z,top=r)=>a.cyl(x+u*k,y+v*k,r*k,l*k,c,z*k,10,top*k);
 for(const d of [-1,1])for(let j=0;j<3;j++)a.line(x+(-32+j*17)*k,y+d*19*k,x+(-19+j*17)*k,y+d*(22+j%2)*k,2*k,'#6db6c6',1);
 board(0,0,55,32,10,'#192738',0);
 board(0,0,56,33,6,hull,9);
 board(0,0,53,30,3,'#be8758',15);
 for(const d of [-1,1]){
   pipe(25*d,0,20,14,'#173347',0,21);
   pipe(25*d,0,20,4,hull,14);
   pipe(25*d,0,18,2,'#aa7242',18);
   board(0,d*15,53,2.5,3,cream,17);
   pipe(d*31,0,5,4,'#2c3541',19);
 }
 board(-12,-3,23,22,17,'#f1dcb7',19);
 for(let j=-1;j<=1;j++)board(-12+j*7,7,5,2,7,'#222d3a',27);
 board(-12,-3,28,26,3,stripe,36);
 pipe(-18,-3,4.3,11,'#263044',39);pipe(-18,-3,4.7,3,'#c63029',47);
 for(const d of [-1,1])a.glow(x+(-12+d*10)*k,y+4*k,k*10,gold,36*k);
 const cargo=1+Math.floor(p.weight/29);
 for(let j=0;j<cargo;j++)a.prop(j===2?'barrel':'crate',x+(9+j%2*13)*k,y-(j<2?6:-6)*k,.44*k,'#c19457',19*k);
 if(p.streak>=3)a.glow(x,y,39*k,gold,22*k);
}
function checkpoint(a,s){
 const {w,h,portrait:up}=s.viewport;
 a.ground('water','#1b566b');a.backdrop('workbenches',1,2,0);
 const seats=s.desks.length,cols=up?5:seats<=24?8:10;
 const rows=Math.max(1,Math.ceil(seats/cols)),sparse=seats<=24;
 const start=h*(sparse?.325:up?.192:.193),end=h-(up?142:81),dy=(end-start)/rows;
 const dx=(w-31)/cols,scale=Math.min(dx/130,dy/110,up?1.47:1.07);
 for(let j=0;j<rows;j++){
   const count=Math.min(cols,seats-j*cols),row=start+(j+.46)*dy;
   if(!count)continue;
   const pier=(count-1)*dx+97*scale;
   for(let plank=0;plank<Math.ceil(pier/19);plank++)a.box((w-pier)/2+plank*19,row+21*scale,18,16*scale,8,plank%3?'#78503e':'#855c47',2);
   for(let i=0;i<count;i++){
     const index=j*cols+i,m=s.crew[index],d=s.desks[index];
     const x=w/2+(i-(count-1)/2)*dx,y=row;
     const x1=x+16*scale,y1=y-5*scale;
     if(d.waiting){
       a.actor(m.number,x,y,.98*scale,cream,'sailor',12);
       a.label(x,y+29*scale,'Next shift',cream,12);
       continue;
     }
     tug(a,x1,y1,scale,d,m.number+s.turn);
     const berth=x-32*scale;
     a.box(berth,y,19*scale,47*scale,12,'#7f583e',1);
     for(const side of [-1,1])a.cyl(berth+side*10*scale,y-18*scale,3*scale,22*scale,'#38313b',0);
     const v=d.tool?x+38*scale:berth;
     a.actor(m.number,v,y+(d.tool?1:9)*scale,.98*scale,d.tool?gold:ice,'sailor',d.tool?25*scale:12);
     if(d.tool)a.glow(x+25*scale,y,18*scale,'#ffa643',30*scale);
     else a.glow(x1-12*scale,y-5*scale,15*scale,'#a4ffff',38*scale);
     const verdictColor=verdict(d);
     if(verdictColor){
       a.ring(x1,y1,47*scale,verdictColor,23*scale,3);
       a.glow(x1,y1,41*scale,verdictColor,35*scale);
     }
     const expected=d.seal===s.seal&&d.expires>=s.day&&Math.abs(d.claim-d.weight)<=s.tolerance?'PASS':'HOLD';
     const brief=s.revealed?(verdictColor?(d.correct?'✓  ':'×  ')+expected:'—'):d.seal+' '+d.expires+'   '+d.claim+'→'+d.weight;
     a.label(x,row+Math.min(.32*dy,42*scale),brief,verdictColor??inks[d.seal],Math.min(up?18:15,dx/8.6,dy*.22));
   }
 }
 a.label(w*.5,up?102:58,'Today '+s.day+'    '+s.seal+' seal    ±'+s.tolerance+' kg',gold,up?24:19);
 a.label(w*.5,up?151:94,s.revealed?'Required ruling   ·   ✓ correct   × missed':'Seal   ·   valid through   ·   cargo → scale',cream,up?19:14);
 if(!seats)for(let i=0;i<4;i++)tug(a,w*(i+.5)/4,h*(.52+.11*(i%2)),1.4,{weight:64,seal:s.seal},i);
}

function nonogram(a,s){
  const {w,h,portrait:up}=s.viewport;
  const tile=up?61:44,side=tile*10,x0=(w-side)/2+27,y0=up?480:142;
  a.ground('marble','#312547');
  a.backdrop('workbenches',1,2,1,up?'transpose':'cover');
  const cx=x0+side*.5,cy=y0+side*.5;
  a.box(cx,cy,side+40,side+41,12,'#492744');
  a.box(cx,cy,side+24,side+34,4,'#bc8643',12);
  a.box(cx,cy,side+15,side+17,4,'#271f3b',16);
  const focus=s.crew.findIndex(m=>m.number===s.focus),cell=s.desks[focus]?.cell;
  const clueSize=(str,available)=>Math.min(up?17:12,(available-2)/(str.length*.57+1));
  for(const j of span(10)){
    const x=x0+(j+.5)*tile,y=y0+(j+.5)*tile;
    a.label(x,y0-50,'ABCDEFGHIJ'[j],ice,up?19:14);
    a.label(x,y0-26,runs(s.cols[j]),cream,clueSize(s.cols[j],tile));
    a.label(x0-(up?101:90),y,String(j+1),ice,up?19:14);
    a.label(x0-42,y,runs(s.rows[j]),cream,clueSize(s.rows[j],up?70:55));
    for(const i of span(10)){
      const n=j*10+i,u=x0+(i+.5)*tile,v=y+13,mark=s.marks[n];
      const selected=n===cell&&!s.revealed;
      const lens=!s.revealed&&cell!=null&&(s.desks[focus].tool?i===cell%10:j===Math.floor(cell/10));
      const glass=s.revealed?['#60ebe6','#758fff','#ffa453','#ee6abc','#e2bb5a'][Math.floor((j+i+s.turn)/3)%5]:gold;
      const c=mark===1?glass:mark===0?'#422944':lens?'#35718b':(j+i)%2?'#294464':'#323b5d';
      a.box(u,v,tile-3,tile-3,mark===1?12:4,c,20);
      if(mark===0&&!s.revealed)for(const d of [-1,1])a.line(u-tile*.21,v+d*tile*.21,u+tile*.21,v-d*tile*.21,3,'#e5969e',24,3);
      if(mark===1){
        a.cyl(u,v,tile*.39,3,s.revealed?'#685b98':'#c87c39',32,8,tile*.31);
        a.cyl(u,v,tile*.28,5,s.revealed?glass:'#ffe079',35,6,tile*.12);
        a.glow(u,v,tile*.55,s.revealed?glass:'#ffb62b',38);
      }
      if(selected){
        a.ring(u,v,tile*.44,mint,26,3);
        a.glow(u,v,tile*.53,mint,32);
      }
    }
  }
  const count=s.desks.length,cols=up?10:4,rows=Math.max(1,Math.ceil(count/2/cols));
  const dx=up?80:70,dy=Math.min(up?98:105,(up?294:472)/rows);
  const k=Math.min(1,dy/80);
  for(const [index,m] of s.crew.entries()){
    const p=s.desks[index];
    const q=index%cols,r=Math.floor(index/cols/2),right=(Math.floor(index/cols)%2)===1;
    const x=up?90+dx*q:(right?w-257:43)+dx*q;
    const y=up?(right?1312:219)+(r-(rows-1)/2)*dy:339+(r-(rows-1)/2)*dy;
    const c=p.tool?ice:'#e6a5ff';
    a.cyl(x,y,27*k,7,'#d6a453',2,12);
    a.cyl(x,y,25*k,5,'#302943',9,12);
    const verdictColor=verdict(p);
    a.ring(x,y,24*k,verdictColor??(m.number===s.focus?mint:gold),15,verdictColor?4:1.75);
    a.glow(x,y,25*k,c,15);
    a.prop('crystal',x+12*k,y-3*k,.43*k,c,14);
    if(p.links)a.glow(x,y,24*k,c,16);
    a.actor(m.number,x-7*k,y+4*k,.85*k,c,'mage',13);
    const status=verdictColor?(p.correct?'✓ ':'× '):'';
    a.label(x,y+18*k,status+(p.coord??'Next'),verdictColor??(m.number===s.focus?mint:c),Math.min(16,dy/5));
  }
  const active=s.desks[focus],row=Math.floor(cell/10),col=cell%10;
  const lens=cell==null?'Find your cell':active.coord+'   ·   '+(active.tool?
    'Column '+'ABCDEFGHIJ'[col]+'   '+runs(s.cols[col]):'Row '+(row+1)+'   '+runs(s.rows[row]));
  a.label(w*.5,up?389:61,s.revealed?'✓ Right   ·   × Missed':lens,cream,up?21:16);
  if(!s.revealed)a.label(w*.5,up?1112:607,'Gold = ink   × = blank   2·3 = two, gap, three',gold,up?18:14);
}
export const scenes={checkpoint,nonogram};
