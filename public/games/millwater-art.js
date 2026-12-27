// Local illustration brushes are shared by the static city and live effects.
export function paintKit(c){
  let seed=100;
  c.lineJoin=c.lineCap='round';
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296}
  const pick=a=>a[Math.floor(rand()*a.length)];
  const range=(n,f)=>{for(let i=0;i<n;i++)f(i)};
  function path(points){
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  }
  function poly(color,...pts){path(pts);c.fillStyle=color;c.closePath();c.fill()}
  function line(color,w,...pts){path(pts);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function box(color,x,y,w,h,r=0){
    c.fillStyle=color;
    if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
    else c.fillRect(x,y,w,h);
  }
  function oval(color,x,y,w,h=w){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function shade(y,y2,...stops){
    const grad=c.createLinearGradient(0,y,0,y2);
    stops.forEach((s,i)=>grad.addColorStop(i/(stops.length-1),s));return grad;
  }
  function text(s,x,y,size,color='#fff5d1',weight=700,font='Arial',max=2000){
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+size+'px '+font;
    c.fillText(s,x,y,max);
  }
  function local(x,y,s,fn){c.save();c.translate(x,y);c.scale(s,s);fn();c.restore()}
  function glow(x,y,size,color){
    const g=c.createRadialGradient(x,y,0,x,y,size);g.addColorStop(0,color);g.addColorStop(1,'#ffbd3600');oval(g,x,y,size);
  }
  function fir(x,y,s,poplar=false){
    local(x,y,s,()=>{
      oval('#22403862',2,0,10,4);
      box('#584433',-1,-12,2.3,12);
      if(poplar){
        const a=pick(['#d09b42','#558851','#8caa51','#c26538']);
        oval('#2c5948',1,-12,8,11);oval(a,-1,-15,7,10);oval('#ffe18f5a',-3,-19,3,5);
      }else{
        for(let i=0;i<3;i++){
          const y=-3-i*6,w=9-i*1.9;
          poly(['#17463c','#24604c','#2c7056'][i],-w,y,0,y-15,w,y,1,y+2);
          poly('#bbce725c',-w,y,0,y-15,-2,y-2,0,y+1);
        }
      }
    });
  }
  function barge(x,y,s,tall){
    local(x,y,s,()=>{
      if(tall)c.rotate(Math.PI/2);
      oval('#133e47a1',-3,4,31,8);
      for(const sign of [-1,1]){
        line('#b9dacc99',1.4,-52,12*sign,-18,8*sign,18,8*sign,27,2*sign);
        line('#b9dacc66',.9,-72,17*sign,-46,15*sign);
      }
      poly('#172d33',-26,-8,19,-8,29,0,19,8,-26,8);
      poly('#eccb8e',-25,-7,19,-7,27,0,19,7,-25,7);
      box('#835330',-19,-6,38,12);
      for(let i=0;i<5;i++){
        box('#ac7943',-15+i*6,-5,5,10);
        line('#d6a85c',1,-14+i*6,-5,-14+i*6,4);
      }
      box('#913a28',-27,-9,12,15,1);
      box('#e7c78f',-25,-8,10,12,1);
      oval('#403738',-20,-1,3);
      glow(23,-2,9,'#ffcc6899');
    });
  }
  function lamp(x,y,s){
    local(x,y,s,()=>{
      oval('#534831a8',0,0,4,2);
      box('#243e43',-1,-15,2,15);
      poly('#32423f',-5,-19,0,-23,5,-19,2,-13,-2,-13);
      glow(0,-16,16,'#ffbd4088');
      box('#ffe386',-2.25,-18,4.5,4.5);
    });
  }
  function garden(x,y,w,h){
    const colors=pick([['#dec06c','#b57a35','#f6d786'],['#8eb15d','#597442','#cedf77'],['#d68742','#895436','#f4b955']]);
    box(colors[1],x,y,w,h,4);
    for(let i=3;i<w-2;i+=7){
      line(colors[0],4,x+i,y+3,x+i-1,y+h-3);
      line(colors[2],1,x+i-2,y+3,x+i-3,y+h-3);
    }
  }
  function road(x,y,w,h,rail){
    const tall=w<h;
    local(x,y,1,()=>{
      if(tall){c.rotate(Math.PI/2);c.translate(0,-w);[w,h]=[h,w]}
      box('#584e3b',0,0,w,h);
      box('#d8b77f',0,1,w,h-2);
      box('#ae875e',0,2,w,h-4);
      range(Math.ceil(w/10),i=>box('#f3d79740',i*10,2+rand()*(h-6),6,2));
      if(rail){
        const d=h*.23;
        for(let i=3;i<w;i+=6)box('#7b5938',i,d-2,2,h-2*d+4);
        for(const r of [d,h-d]){
          line('#483b32',2.6,0,r,w,r);
          line('#e6ccc0',1,0,r-1,w,r-1);
        }
      }
    });
  }
  function bridge(x,y,w,h,angle){
    local(x,y,1,()=>{
      c.rotate(angle);
      box('#092e3e66',-w/2+4,-h/2+7,w,h,6);
      box('#4d5652',-w/2,-h/2,w,h,4);
      road(-w/2,-h/2+4,w,h-8,true);
      for(const side of [-1,1]){
        const y=side*(h/2-2);
        line('#e0c297',2,-w/2,y,w/2,y);
        for(let i=-w/2;i<=w/2;i+=w/6){
          box('#4a5148',i-3,y-4,7,7);box('#f7dfa8',i-3,y-5,7,3);
        }
      }
    });
  }
  function tram(x,y,s,tall){
    local(x,y,s,()=>{
      if(tall)c.rotate(Math.PI/2);
      oval('#12291e72',0,5,25,8);
      box('#612d2a',-21,-7,42,16,4);box('#c5372a',-21,-6,42,12,3);
      box('#ffcc6d',-21,2,42,2);range(6,i=>box('#ffe698',-19+i*6.5,-4,5,5,1));
      box('#3d5057',-23,-12,46,8,3);box('#d4cbab',-20,-11,40,4,1);
      line('#2c3d40',1.5,-7,-11,0,-18,7,-11);
      glow(22,0,12,'#ffff98cc');oval('#fff9b3',21,0,2);
    });
  }
  function wheel(x,y,r,metal=false,angle=0){
    local(x,y,r/15,()=>{
      oval('#41332c',0,0,16);
      oval(metal?'#335065':'#a0552d',0,0,14);
      oval('#3f3731',0,0,11.5);
      c.rotate(angle);
      range(10,()=>{
        c.rotate(Math.PI/5);
        box(metal?'#82a5ab':'#d28c40',-1.1,0,2.3,13);
        box(metal?'#c0dbd0':'#e7ad6a',-2.8,13,5.5,2);
      });
      oval('#563528',0,0,4);oval('#ffe097',0,0,2.3);
    });
  }
  function chimney(x,y,h){
    poly('#8a462e',x-6,y,x-4,y-h,x+4,y-h,x+6,y);
    poly('#c35d38',x-6,y,x-4,y-h,x,y-h,x+1,y);
    range(4,i=>box('#532c25a6',x-4.5,y-3-h*i/4,9,1.2));
    box('#763f31',x-6,y-h-3,12,4);
    box('#ed9e58',x-6,y-h-4,12,2);
    oval('#4e4943',x,y-h-2.7,4,1);
    range(4,i=>oval('#e7dfc3'+['82','64','4e','29'][i],x+i*3,y-h-7-i*3,2.3+i*1.2));
  }
  function windowPane(x,y,lit){
    box('#7a4939',x-1,y-1,8.6,10,1);
    box(lit?'#ffb347':'#204151',x,y,6.5,8);
    if(lit){
      box('#fff59c',x+.6,y+1,5.2,5.5);glow(x+3,y+4,10,'#ffd35f75')
    }
    box('#5e4933',x+2.7,y,.9,8);box('#714934',x,y+3,6.5,1);
    box('#fff0b8',x-1,y+8,8.5,1);
  }
  const roofs=[
    ['#436374','#253e53','#708d94'],['#9d4a38','#6d332b','#d77147'],
    ['#357467','#20585b','#70a288'],['#656485','#343e53','#a198ad']
  ];
  function house(x,y,w,h,d,roof,wall,lit=2){
    local(x,y,1,()=>{
      const l=-w/2,r=w/2,t=-h,p=Math.min(16,w*.39),e=d*.46;
      poly('#735036',l,0,r,0,r+d,-e,l+d,-e);
      poly('#684436',r,0,r+d,-e,r+d,t-e,r,t);
      box(wall,l,t,w,h);
      box(shade(t,0,'#fff4cb3f','#75351727'),l,t,w,h);
      box('#372d2950',l,t,w,3);box('#815540',l,-4,w,4);
      for(let i=0;i<h/14-.25;i++){
        const ty=-14-i*14;
        line('#723e2e',1.3,l,ty+11,r,ty+11);
        for(let a=l+4;a<r-7;a+=11)windowPane(a,ty,i<lit);
        for(let a=3;a<d-4;a+=8)box(i<lit?'#ffba5c':'#213944',r+a,ty-a*.46,3.5,5.7);
      }
      for(const a of [l,r-2])box('#915e3e',a,t,2,h);
      poly(wall,l,t,0,t-p,r,t);
      line('#643b32',2,l,t-1,0,t-p,r,t-1);
      windowPane(-3,t-6,lit>=3);
      poly(roof[1],-2,t-p,0,t-p-3,d,t-p-e-3,d+r+3,t-e-1,r+3,t+1);
      poly(roof[0],0,t-p-3,d,t-p-e-3,d+r+3,t-e-4,r+3,t-3);
      for(let i=.15;i<1;i+=.19)line(roof[1],.85,i*(r+3),t-p-3+i*p,d+i*(r+3),t-p-e-3+i*p);
      poly(roof[2],l-3,t-3,d+l-3,t-e-3,d,t-p-e-3,0,t-p-3);
      line('#fedfa8',1.4,l-3,t-3,0,t-p-3,d,t-p-e-3);
      line(roof[1],3,l-3,t-1,0,t-p-2,r+3,t-2);
      box('#422f29',-4,-11,8,11,1);box('#9e6033',-3,-10,6,10);
      oval('#f7c074',1,-4,1);
    });
  }
  function civic(clock,on){
    house(-8,2,50,26,16,roofs[0],'#ecc98b');
    box('#a27a50',-12,-53,19,51);
    box('#efce97',-12,-53,15,51);
    poly('#1d5156',-15,-52,-5,-70,10,-53);
    poly('#75a486',-15,-52,-5,-70,-5,-52);
    line('#ffe3ac',1.6,-5,-68,-5,-77);
    poly('#e54729',-5,-77,9,-74,-5,-71);
    if(clock){
      if(on)glow(-4,-42,22,'#ffdf64');
      oval('#774e37',-4.5,-42,7);oval(on?'#fff6af':'#bbbdae',-4.5,-42,5.8);
      line('#203d43',1.2,-4,-46,-4,-42,-1,-40);
    }else{
      box('#4d514a',-8,-46,7,15,3);box('#403330',-8,-35,7,4);
      poly('#ffa64b',-8,-37,-6,-43,-4,-44,-2,-43,-1,-37);
    }
    box('#47342b',-9,-18,9,18,3);box('#fac66f',-7,-16,5,16);
  }

  function structure(b){
    const lit=b.lit??1;
    poly('#2440396e',-35,-9,-23,-36,6,-41,49,-24,56,-7,17,4,-28,5);
    oval('#383b2d55',5,0,39,7);
    if(b.role==='Hall'){civic(b.clock,b.clockLit);return}
    if(b.role==='Garden'){
      if([1,8,11].includes(b.slot)){
        range(2,row=>range(5,j=>fir((j-2)*15,-24+row*15,1.08+(j%3)*.14,true)));
        range(8,i=>oval('#ffec9e',-36+rand()*72,-7+rand()*4,1.2,1.5));
      }else {
        garden(-33,-28,64,30);
        range(4,i=>fir(-33+22*i,-31,.72+rand()*.38,i%2===1));
      }
      line('#edd391',2,-33,2,31,2);
      range(7,i=>line('#704934',1.5,-33+10*i,-1,-33+10*i,5));
      return;
    }
    const wall=pick(['#efd39a','#f5dfb0','#d6ab77','#f6ce8c']);
    const palette=pick([0,1,2]);
    const h=15+14*((b.floors??1)-1);
    if(b.role==='Cottage'){
      house(-8,0,37,16,15,roofs[0],wall,0);garden(18,-8,19,11);return;
    }
    if(b.role==='Mill'){
      const power=b.mode==='power';
      poly('#154f57',-47,-16,-26,-24,-9,1,-37,8,-49,2);
      line('#62c8c3',2,-40,0,-36,2,-26,-1,-16,0);
      house(-5,0,36,h,21,roofs[palette===0?3:0],wall,lit);
      if(palette===1 && h>=29){
        line('#874537',1.6,-21,-25,-7,-15,-21,-15,-7,-25);
        box('#9a5731',-10,-26,2,11);
      }else if(palette===2 && h>=29){
        box('#594135',11,-46,6,8);box('#dfa979',10,-47,8,3);
      }
      wheel(-24,-10,13,power);
      if(power){glow(-24,-11,22,'#74fdffbf');bolt(-24,-11,1.16)}
      range(3,i=>box('#f3da9c',20+i*4,-6-i*1.5,4,6,1));
    }else if(b.role==='Works'){
      chimney(15,-14,43);
      house(-13,0,30,h,17,roofs[3],'#e5c79f',lit);
      for(const x of [9,32]){
        line('#223b43',2,x,-3,x,-39);
        line('#354854',2.2,x-5,-35,x+5,-35);
        for(const a of [-4,4]){
          box('#1a5767',x+a-1.5,-40,3,5,1);
          box('#95dbcf',x+a-1.5,-39,3,1.6);
        }
      }
      for(const x of [5,13])line('#173348',.9,x,-40,x+10,-34,x+23,-40);
      box('#20353d',7,-19,28,20,2);box('#4e737a',9,-17,24,16);
      oval('#243e4b',21,-10,10);bolt(21,-10,.93);
      glow(21,-10,15,'#ffe87080');
    }else if(b.role==='Kiln'){
      chimney(23,-15,46);
      house(-11,0,34,h,14,roofs[1],palette===1?'#d69f6b':palette===2?'#e2b784':'#ba8059',lit);
      if(palette===0||b.upgraded)chimney(13,-20,34);
      const baking=b.mode==='bread';
      box('#803f29',11,-16,23,17,5);
      oval('#542c23',22,-7,12,12);
      oval('#ff822d',22,-6,8,8);oval('#ffe866',22,-4,5,5);
      box('#a06544',8,-2,31,6);
      range(4,i=>box(baking?'#f1c26b':'#cc733d',9+i*7,-2,6,5,1));
      if(baking){glow(22,-6,18,'#ff9935ac');loaf(22,-9,1)}
    }else{
      house(-12,0,31,h,15,roofs[2],wall,lit);
      house(13,1,23,18,12,roofs[2],'#d5a66f',1);
      box('#2b454a',6,-12,16,13,3);box('#4e6f69',4,-14,20,3);
      line('#674630',1.5,-30,3,-16,3,-2,3,14,3);
      box('#a7582b',-30,-4,18,6);box('#ffde84',-30,-5,18,2);
      for(const x of [-28,-15])oval('#422d1a',x,2,3);
    }
  }
  function bolt(x,y,s){local(x,y,s,()=>poly('#fff3a9',1,-9,-6,1,0,1,-2,9,7,-2,2,-2))}
  function loaf(x,y,s){
    local(x,y,s,()=>{
      oval('#ffe493',0,0,9,5);
      for(let x=-4;x<=4;x+=4)line('#784637',1.2,x,-4,x-1,0);
    });
  }
  function terrain(W,H){
    box(shade(0,H,'#337f8f','#207488','#245673'),0,0,W,H);
    range(3800,()=>{
      const x=rand()*W,y=rand()*H;
      box(pick(['#75d8dd55','#a3ebca55','#124d654d']),x,y,5+rand()*32,rand()*2+1);
    });
    const bank=()=>{
      range(Math.ceil(W/13),i=>{
        const x=i*13,y=15+Math.cos(x/110)*17+rand()*19;
        oval('#25584d',x,y,27,20);fir(x,y+29,1.6+rand(),i%6===2);
      });
    };
    bank();
    range(Math.ceil(W/11),i=>{
      const x=i*11,y=H-8+10*Math.cos(x/84)+rand()*18;
      oval('#3e6739',x,y,25,14);fir(x,y,(.98+rand()*.82),i%7===1);
    });
  }
  function wardPanel(X,Y,w,h,unit){
    const r=unit*.4;
    for(const [color,k,dy] of [['#10465999',7,7],['#6ed2cbbf',4,4],['#634941',0,6],['#b78c60',0,3],['#e0c389',0,0],['#667b48',-3,0],['#789849',-6,0]]){
      box(color,X-k,Y-k+dy,w+2*k,h+2*k,r+k);
    }
    range(120,()=>{
      const x=X+14+rand()*(w-28),y=Y+14+rand()*(h-28);
      oval(pick(['#3d613e40','#c7c96160','#a2b96477']),x,y,8+rand()*17,6+rand()*10);
    });
    for(let x=0;x<w-2*r;x+=unit*.14){
      line('#8c6f57',1.4,X+r+x,Y+h,X+r+x+1,Y+h+5);
    }
  }

  function valley(map,city,plots){
    const {width:W,height:H,tall}=map;
    terrain(W,H);
    for(const b of map.wards){
      const {x,y,w,h,unit,cw,ch,rw,cols,lines}=b,ward=city.wards[b.i];
      const rail=!!ward?.spans;
      wardPanel(x,y,w,h,unit);
      for(let i=1;i<cols;i++)road(x+i*cw-rw/2,y+4,rw,h-8,rail&&i===2);
      for(let i=1;i<lines;i++)road(x+4,y+i*ch-rw/2,w-8,rw,rail&&i===2);
      range(32,i=>{
        const t=rand();
        const ax=i%2===0?x+unit*.22+t*(w-.44*unit):x+(i%4===1?.08*unit:w-.08*unit);
        const ay=i%2===0?y+(i%4===2?h-.09*unit:unit*.1):y+unit*.22+t*(h-.44*unit);
        fir(ax,ay,(.28+rand()*.32)*unit/45,i%3===0);
      });
    }
    for(const {x1,x2,y1,y2,rw} of crossings(map)){
      bridge((x1+x2)/2,(y1+y2)/2,Math.hypot(x2-x1,y2-y1)+12,rw+10,Math.atan2(y2-y1,x2-x1));
    }
    for(const site of map.sites){
      const {x,y,s,cw,ch,unit,ward:i,slot,n}=site;
      seed=1737*i+441*slot+133;
      const ward=city.wards[i],actor=plots.get(n);
      const annex=ward?.annexes?.[slot===4?0:slot===7?1:-1];
      const role=actor?({mill:'Mill',works:'Works',kiln:'Kiln',depot:'Depot'}[actor.business]||'Cottage')
        :slot===5?'Hall':({power:'Works',bread:'Mill',access:'Depot'}[annex]||'Garden');
      const base=y+(role==='Hall'?29:role==='Garden'?14:13)*s;
      const entry=cw*.355,deep=ch*.38;
      line('#e4c996',unit*.067,x,y-ch*.46,x,base,x+cw*.45,base);
      line('#e4c996',unit*.075,x,base,x,y+ch*.45);
      for(const side of [-1,1]){
        const edge=x+side*entry;
        if(role==='Garden'||rand()<.4)garden(edge-.125*unit,y-deep+unit*.04,.24*unit,.18*unit);
        for(let j=0;j<3;j++)fir(edge+(rand()-.5)*.16*unit,y-deep+.1*unit+j*.14*unit,s*(.52+rand()*.38),j===2||rand()<.34);
        range(4,j=>oval('#3c6540',edge+(j-2)*3*s,y+ch*.28+rand()*3*s,3.4*s,2.6*s));
      }
      if(map.wards.length<5){
        for(let j=0;j<5;j++){
          const ax=x+((j-2)*.17)*cw,ay=y+.38*ch;
          if(j!==2)fir(ax,ay,(.36+rand()*.4)*s,j%2===0);
        }
      }
      local(x,base,s,()=>{
        structure({role,slot,...actor,clock:ward?.clock,clockLit:ward?.clockLit});
        if(actor?.upgraded){
          box('#6b4535',-37,-32,2,36);
          poly('#ffe482',-36,-32,-23,-28,-36,-24);line('#ffffff',1,-34,-30,-34,-26);
        }
      });
      if(!actor&&annex)text('CIVIC',x,base+9*s,Math.max(12,8*s),'#fffbe4',800,'Arial');
    }
    for(const {x,y,cols,lines,cw,ch,rw,unit} of map.wards){
      for(let cx=1;cx<cols;cx++)for(let cy=1;cy<lines;cy++)lamp(x+cx*cw+rw*.79,y+cy*ch-rw*.8,unit*.008);
    }
    const vign=c.createRadialGradient(W*.5,H*.48,160,W*.5,H*.48,1140);
    vign.addColorStop(0,'#f6bd5a0b');vign.addColorStop(.65,'#143f4711');vign.addColorStop(1,'#09293c65');
    box(vign,0,0,W,H);
  }

  return {c,box,poly,line,shade,oval,text,local,glow,lamp,tram,barge,bolt,loaf,wheel,valley};
}

export function crossings(map){
  const out=map.roads.map(({a,b,vertical})=>{
    const l=map.wards[a],r=map.wards[b],rw=Math.min(l.rw,r.rw);
    return vertical ? {x1:l.x+2*l.cw,y1:l.y+l.h,x2:r.x+2*r.cw,y2:r.y,rw}
      :{x1:l.x+l.w,y1:l.y+2*l.ch,x2:r.x,y2:r.y+2*r.ch,rw};
  });
  if(map.wards.length===1){
    const {x,y,cw,ch,w,h,rw}=map.wards[0];
    out.push({x1:x+w,y1:y+2*ch,x2:map.width,y2:y+2*ch,rw},{x1:x+2*cw,y1:0,x2:x+2*cw,y2:y,rw});
  }
  return out;
}
