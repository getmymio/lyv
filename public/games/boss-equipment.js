// Bounds and grip positions in the local sheet, preferred length in rig units.
// Attach to the wrist after solving the arm, before the hand is drawn.
const weapons={
  vey:[95,1,974,214,292,93,216],brann:[40,136,1212,450,220,290,333],
  sova:[0,383,1254,600,187,491,330],varro:[0,553,1254,806,110,682,398],
  silt:[41,763,1207,1010,218,868,334],orrin:[0,939,1248,1254,174,1061,410]
};
// Stop the distal end on the arena floor. A grounded axe should bury its
// cutting edge at impact without carrying the whole head through the mat.
export function floorAngle(id,handY,angle){
  if(angle<=0)return angle;
  const [left,,right,,gx,,length]=weapons[id];
  const radius=(right-gx)*length/(right-left);
  const clearance=Math.max(0,(-handY-12)/radius);
  return Math.min(angle,Math.asin(Math.min(1,clearance)));
}
let sheet,ready;
export function prepareWeapons(){
  return ready??=import('./boss-weapons.js').then(async({weaponsSheet})=>{
    const img=new Image();img.src=weaponsSheet;
    await img.decode();sheet=img;
  });
}
// Palm position is the centre of the curled fingers. Retain the same
// wrapped hilt diameter and palm spacing, even when foreshortening a blade.
const gripEnd={vey:405,brann:352,sova:257,varro:343,silt:375,orrin:460};
function gripFist(c,kit,arm,angle){
  const {hand,angle:wrist}=arm;
  c.save();c.translate(hand.x,hand.y);
  const paired=kit.id==='orrin'||kit.id==='varro';
  const size=Math.min(paired?1.02:1.1,kit.style.hand);
  // Keep cuff cloth running into the palm. The forearm steers the wrist,
  // while the fingers close across the shaft with the thumb on its edge.
  c.rotate(wrist);
  const img=kit.fist;
  c.drawImage(img,0,0,img.width*.46,img.height,-31,-20*size,33,41*size);
  const relative=angle-wrist+Math.PI*.5;
  c.rotate(.24*Math.sin(relative*2));
  c.scale(size,size);
  const occlusion=c.createRadialGradient(0,1,8,0,1,30);
  occlusion.addColorStop(0,'#1b0d08dc');occlusion.addColorStop(1,'#1b0d0800');
  c.fillStyle=occlusion;c.fillRect(-30,-30,60,60);
  c.drawImage(img,-43,-23,62,47);
  // A small return of the thumb occludes the grip where the first finger
  // wraps it. Skin comes from the same fist atlas as the knuckles.
  c.save();c.translate(6,-7);c.rotate(-.54);
  c.beginPath();c.ellipse(0,0,13,5.4,0,0,Math.PI*2);c.clip();
  c.drawImage(img,img.width*.61,img.height*.33,img.width*.23,img.height*.23,-14,-6,28,12);
  c.restore();
  c.restore();
}

function blade(c,p,id,hand,angle){
  const [left,top,right,bottom,gx,gy,length]=weapons[id];
  // Foreshorten toward the lens when the point would go outside the stream.
  const dx=Math.cos(angle)*p.face,dy=Math.sin(angle);
  const x=p.x+hand.x*p.k*p.face,y=p.y+hand.y*p.k;
  const inset=24,topEdge=p.tall?186:98;
  const roomX=(dx<0?x:p.w-x)-inset,roomY=dy<0?y-topEdge:p.h-y-80;
  const room=Math.min(roomX/(Math.abs(dx)||.001),roomY/(Math.abs(dy)||.001))/p.k;
  const full=length/(right-left);
  const guard=gripEnd[id];
  const grip=(guard-gx)*full;
  const k=Math.max(full*.27,Math.min(full,(room-grip)/(right-guard)));
  c.save();
  c.translate(hand.x,hand.y);
  c.rotate(angle);
  // Let the cutting edge lead the streak. A rising cut travels against
  // the ordinary arc. Stop drawing it once the weapon begins to recover.
  const slash=p.strike*(1-Math.min(1,p.active*1.7));
  if(slash>0&&!['kick','air','dash','wheel','breaker'].includes(p.name)){
    const reverse=p.rising||id==='vey'&&hand===p.arms[0].hand;
    const radius=grip+(right-guard)*k;
    const sweep=slash*(p.name==='heavy'||p.signature==='execute'?1.25:.76);
    c.save();
    if(reverse)c.scale(1,-1);
    c.globalCompositeOperation='lighter';
    c.strokeStyle=id==='sova'?'#94eafe':id==='varro'?'#de4135':'#fff6ce';
    for(let i=0;i<5;i++){
      const r=radius-i*8;
      for(let segment=0;segment<6;segment++){
        c.globalAlpha=slash*(1-segment/6)*(.51-i*.08);
        c.beginPath();c.arc(0,0,r,-sweep*(segment+1)/6,-sweep*segment/6);
        c.lineWidth=(6-i*.7)*(1-segment/7);c.stroke();
      }
    }
    c.restore();
  }
  // Staggered rows share a little vertical space near the tips.
  c.scale(full,full);
  c.translate(-gx,-gy);
  c.beginPath();
  const mask={
    brann:[[40,221],[954,221],[1050,136],[1212,136],[1212,450],[1010,450],[945,375],[287,370],[220,450],[40,450]],
    sova:[[0,441],[199,441],[284,383],[379,383],[404,440],[1012,454],[1254,436],[1254,552],[944,566],[413,559],[320,600],[0,600]],
    varro:[[0,603],[294,603],[390,553],[468,553],[591,597],[1254,579],[1254,790],[960,759],[608,780],[408,806],[238,796],[0,790]],
    silt:[[41,814],[479,801],[812,830],[1188,763],[1207,763],[1207,941],[786,975],[238,972],[195,1010],[41,1010]],
    orrin:[[0,1013],[902,1013],[1088,939],[1248,939],[1248,1254],[0,1254]]
  }[id];
  if(mask){
    for(const [x,y] of mask)c.lineTo(x<guard?x:guard+(x-guard)*k/full,y);
    c.closePath();c.clip();
  }
  c.drawImage(sheet,left,top,guard-left,bottom-top,left,top,guard-left,bottom-top);
  c.drawImage(sheet,guard,top,right-guard,bottom-top,guard-.8,top,(right-guard)*k/full+.8,bottom-top);
  c.restore();
}
export function drawEquipment(c,p,kit,layer){
  if(!sheet)return;
  const id=kit.id,arms=p.arms;
  if(layer==='back')return;
  if(id==='morrow'||id==='raze'){
    for(const {hand,angle} of arms){
      c.save();c.translate(hand.x,hand.y);c.rotate(angle);
      if(id==='morrow'){
        for(let i=-1;i<=1;i++){
          c.beginPath();c.moveTo(27,i*12);c.quadraticCurveTo(68,i*15-18,102-Math.abs(i)*11,i*18);
          c.lineTo(13,i*12+8);c.closePath();c.fillStyle='#ded3ad';c.fill();
          c.strokeStyle='#39271a';c.stroke();
        }
      }else{
        const glow=c.createRadialGradient(0,0,1,0,0,68);
        glow.addColorStop(0,'#ffda69');glow.addColorStop(.47,'#ff531082');glow.addColorStop(1,'#c0300000');
        c.fillStyle=glow;c.globalCompositeOperation='lighter';c.fillRect(-70,-70,140,140);
      }
      c.restore();
    }
  }else if(id==='vey'){
    const high=-.43+.57*p.strike-.22*p.wind;
    const low=2.41+.39*p.strike+.34*p.wind;
    blade(c,p,id,arms[1].hand,high);
    blade(c,p,id,arms[0].hand,low);
    gripFist(c,kit,arms[1],high);
    gripFist(c,kit,arms[0],low);
  }else if(weapons[id]){
    const a=arms[0].hand,b=arms[1].hand;
    const angle=id==='varro'||id==='orrin'?Math.atan2(b.y-a.y,b.x-a.x):p.weaponAngle;
    blade(c,p,id,a,angle);
    if(id==='varro'||id==='orrin')gripFist(c,kit,arms[1],angle);
    gripFist(c,kit,arms[0],angle);
  }
}
