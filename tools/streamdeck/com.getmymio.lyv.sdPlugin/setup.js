window.connectElgatoStreamDeckSocket=(port,uuid,event,info,actionInfo)=>{
  const action=JSON.parse(actionInfo);
  const context=action.context || uuid;
  const saved=action.payload.settings??{};
  const get=id=>document.getElementById(id);
  const socket=new WebSocket('ws://127.0.0.1:'+Number(port));
  const send=(event,payload)=>socket.send(JSON.stringify({event,action:action.action,context,payload}));
  const config=()=>({mode:get('mode').value,port:get('port').valueAsNumber});
  const message=(value,error=false)=>{
    get('status').textContent=value;
    get('status').classList.toggle('error',error);
  };
  let boards=[],request=0;
  const currentBoard=()=>boards.find(b=>b.id===get('board').value);
  const currentTile=()=>currentBoard()?.buttons.find(t=>t.id===get('tile').value);
  function showBehavior(){
    const tile=currentTile();
    get('save').disabled=!tile;
    get('behavior').textContent=({
      press:'Press once to run.',hold:'Tap or hold for 0.6 seconds.',toggle:'Each press advances the cycle.',
      momentary:'Press and release run different actions.',
    })[tile?.behavior]??'';
  }
  function loadTiles(){
    const board=currentBoard();
    const tiles=board?.buttons??[];
    get('tile').replaceChildren(new Option('Choose a button',''),...tiles.map(t=>new Option(t.label,t.id)));
    if(board?.id===saved.boardId && tiles.some(t=>t.id===saved.tileId))get('tile').value=saved.tileId;
    showBehavior();
  }
  function clear(){
    request++;
    boards=[];
    get('board').replaceChildren();
    loadTiles();
    get('warning').hidden=get('mode').value!=='live';
  }
  function browse(){
    clear();
    if(!get('port').reportValidity())return;
    if(socket.readyState!==1)return message('Reopen this key in Stream Deck.',true);
    message('Reading Launchpad…');
    send('sendToPlugin',{kind:'browse',id:request,...config()});
  }
  get('port').value=saved.port??8780;
  get('mode').value=saved.mode==='live'?'live':'rehearsal';
  get('port').oninput=()=>{clear();message('Refresh to load this port.');};
  get('mode').onchange=browse;
  get('reload').onclick=browse;
  get('board').onchange=loadTiles;
  get('tile').onchange=showBehavior;
  get('setup').onsubmit=e=>{
    e.preventDefault();
    const tile=currentTile();
    if(!tile || socket.readyState!==1)return;
    send('setSettings',{...config(),boardId:currentBoard().id,tileId:tile.id,behavior:tile.behavior,label:tile.label});
    message('Assigned to '+tile.label+'.');
  };
  socket.onopen=()=>{
    socket.send(JSON.stringify({event,uuid}));
    browse();
  };
  socket.onclose=()=>{clear();message('Close and reopen this key in Stream Deck.',true);};
  socket.onmessage=({data})=>{
    const {event,payload}=JSON.parse(data);
    if(event!=='sendToPropertyInspector'||!payload || payload.id!==undefined && payload.id!==request)return;
    if(payload.message)return message(payload.message,payload.error);
    if(!Array.isArray(payload.boards))return;
    boards=payload.boards;
    get('board').replaceChildren(...boards.map(b=>new Option(b.name,b.id)));
    if(boards.some(b=>b.id===saved.boardId))get('board').value=saved.boardId;
    loadTiles();
    message(boards.length?'Choose a button and assign the key.':'Create a board in Lyv Launchpad first.');
  };
};
