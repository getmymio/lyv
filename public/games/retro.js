// Nonogram's six inks are shared by the puzzle, reference panel and cartridge art.
const ink='#0e1429', slate='#253357', mint='#82f6cd', cream='#fff0bd', coral='#ff927e', blue='#aabfff';
// Keep unrevealed solutions off the display client. Badges mark collection slots.
const badges=[[4,14,31,14,4],[4,4,31,4,4],[0,17,31,31,14],[4,10,17,10,4],[21,31,14,10,17]];
const mascot=[4,14,31,21,31,10,10];
export function drawBoard(canvas,s) {
  const c=canvas.getContext('2d');
  if(!c) throw Error('2D canvas unavailable');
  const {w=1200,h=440,portrait:v}=s.viewport||{};
  let dx=canvas.width/w,dy=canvas.height/h;
  c.imageSmoothingEnabled=false;
  function rect(x,y,w,h,colour){
    c.fillStyle=colour;
    c.fillRect(Math.round(x*dx),Math.round(y*dy),Math.round((x+w)*dx)-Math.round(x*dx),Math.round((y+h)*dy)-Math.round(y*dy));
  }
  function block(x,y,w,h,colour,q=5){
    rect(x+q,y,w-2*q,h,colour); rect(x,y+q,w,h-2*q,colour);
  }
  function label(text,x,y,size,colour,align='left',limit=290){
    c.save();
    c.scale(dx,dy);
    c.fillStyle=colour;
    c.font='bold '+size+'px Consolas, "Courier New", monospace';
    c.textAlign=align; c.textBaseline='middle';
    c.fillText(text,x,y,limit);
    c.restore();
  }
  function sprite(rows,x,y,n,colour){
    rows.forEach((mask,row)=>{
      for(let b=0;b<5;b++) if(mask&(1<<b)) rect(x+b*n,y+row*n,n,n,colour);
    });
  }
  function card(x,y,w,h,edge){
    block(x,y+5,w,h,ink,10); block(x,y,w,h,edge,9); block(x+3,y+3,w-6,h-6,ink,7);
  }

  if(s.viewport){
    rect(0,0,w,h,ink);
    for(let i=0;i<450;i++) {
      const x=i*191%w,y=i*111%h;
      rect(x,y,3,3,slate);
      if(i%8===0){rect(x-4,y,11,2,slate);rect(x,y-4,2,11,slate);}
    }
    // Each side yard hosts the contributors to one axis of the puzzle.
    const k=v?1.88:1.34;
    c.save();
    c.translate((w/2-580*k)*dx,(h/2-218*k)*dy);
    dx*=k;dy*=k;
    card(360,7,441,422,blue);
  } else {
  rect(0,0,1200,440,ink);
  for(let j=0;j<17;j++)for(let i=0;i<46;i++)rect(i*27,j*27,3,3,slate);
  for(let i=0;i<60;i++){
    const x=i*167%1200,y=i*71%440;
    rect(x,y-4,2,10,slate); rect(x-4,y,10,2,slate);
  }
  card(360,7,441,422,blue);
  card(32,36,292,352,mint);
  sprite(mascot,52,53,5,mint);
  label('HOW TO READ',95,74,26,mint);
  rect(52,102,252,3,slate);
  label('3',61,149,34,cream);
  label('1 1',49,242,28,cream);
  for(let i=0;i<5;i++){
    block(110+40*i,130,35,35,i>0&&i<4?mint:slate,3);
    block(110+40*i,224,35,35,i===1||i===3?mint:slate,3);
  }
  sprite([17,10,4,10,17],198,232,4,coral);
  label('Three in a row',53,192,23,blue);
  label('Leave a gap',53,287,23,blue);
  rect(52,315,252,3,slate);
  label('0 = EMPTY',53,352,25,cream);
  }
  for(let i=0;i<5;i++){
    const x=481+61*i,y=136+61*i;
    label('ABCDE'[i],x,32,23,blue,'center');
    label(String(i+1),383,y,23,blue,'center');
    for(let axis=0;axis<2;axis++){
      const cx=axis?x:420,cy=axis?75:y;
      const k=axis*5+i;
      block(cx-27,cy-27,54,54,s.complete[k]?mint:cream);
      label(s.clues[k],cx,cy+1,25,ink,'center',49);
    }
    for(let j=0;j<5;j++){
      const col=481+j*61,key=5*i+j,v=s.cells[key];
      if(key===s.last) block(col-30,y-30,60,60,coral);
      block(col-27,y-27,54,54,v===1?(s.title?cream:mint):slate,4);
      if(v===1){
        rect(col-20,y-20,24,4,cream); rect(col-20,y-16,4,8,cream);
        rect(col-17,y+18,36,4,ink); rect(col+15,y+12,4,6,ink);
      } else if(v===-1) sprite([17,10,4,10,17],col-15,y-15,6,coral);
      else rect(col-2,y-2,4,4,blue);
      if(s.marks?.[key]) rect(col+12,y-22,10,9,[ink,blue,coral,cream,ink][s.marks[key]]);
    }
  }
  if(s.viewport){c.restore();return;}
  const solved=s.collection.length;
  card(837,36,330,352,coral);
  label('PIXEL ALBUM',862,77,28,coral);
  label(String(solved).padStart(2,'0')+'/10',1142,77,23,cream,'right');
  rect(861,102,281,3,slate);
  for(let i=0;i<10;i++){
    const x=863+58*(i%5),y=124+62*Math.floor(i/5);
    block(x,y,50,51,slate,4);
    const unlocked=i<solved;
    sprite(unlocked?badges[i%5]:[14,17,4,0,4],x+10,y+10,6,unlocked?mint:blue);
  }
  rect(861,257,281,3,slate);
  label(s.title?'RESTORED':s.last<0?'FIRST MOVE':'LAST MOVE',862,294,23,coral);
  const action=s.cells[s.last]===1?'FILLED':s.cells[s.last]===-1?'MARKED':'CLEARED';
  label(s.title|| (s.last<0?'Find a 5 or 0':'ABCDE'[s.last%5]+(1+Math.floor(s.last/5))+'  '+action),862,342,30,cream,'left',275);
}

export {artists as battleLabels} from './artists.js';
export function createRetro(canvas){
  let current;
  function paint(){ if(current) drawBoard(canvas,current); }
  return {
    update(s){current=s;paint();},
    resize(w,h){canvas.width=w;canvas.height=h;paint();},
    motion(){},destroy(){current=null;}
  };
}
