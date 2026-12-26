// The inspector receives only display labels and identifiers. Session tokens
// and the rest of the operator snapshot stay inside this Node process.
const gestures={press:['tap'],toggle:['tap'],hold:['tap','hold'],momentary:['down','up']};

function endpoint({mode,port}) {
  if (!['rehearsal','live'].includes(mode)) throw new Error('Choose Rehearsal or Live.');
  if (!Number.isInteger(port) || port<1 || port>65535) throw new Error('Enter the local Lyv port.');
  return 'http://127.0.0.1:'+port;
}

export function createOperator(fetcher=fetch) {
  async function request(url,init={}) {
    let response,data;
    try {
      response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(init.body?12000:3000),...init});
      data=await response.json();
    } catch {
      throw new Error(init.body?'Check the action in Lyv before pressing again.':'Start Lyv and check its local port.');
    }
    if (!response.ok) throw new Error(typeof data.error==='string'?data.error.slice(0,180):'Lyv rejected the request.');
    return data;
  }

  async function read(settings) {
    const base=endpoint(settings);
    const status=await request(base+'/api/status');
    if (status.product!=='Lyv! by Mymio') throw new Error('This port does not belong to Lyv.');
    const state=await request(base+'/api/state?mode='+settings.mode);
    if (state.mode!==settings.mode || !Number.isSafeInteger(state.revision) || !Array.isArray(state.show?.boards))
      throw new Error('Refresh the Launchpad list in Stream Deck.');
    return state;
  }

  async function browse(settings) {
    const state=await read(settings);
    return state.show.boards.map(board=>({
      id:board.id,name:board.name,
      buttons:board.tiles.map(tile=>({id:tile.id,label:tile.label,behavior:tile.behavior??'press'})),
    }));
  }

  async function press(settings,gesture) {
    const {boardId,tileId,behavior,label,mode}=settings;
    if (!Object.hasOwn(gestures,behavior) || !gestures[behavior].includes(gesture)) throw new Error('Choose a matching button gesture.');
    const state=await read(settings);
    const tile=state.show.boards.find(b=>b.id===boardId)?.tiles.find(t=>t.id===tileId);
    if (!tile || (tile.behavior??'press')!==behavior || tile.label!==label)
      throw new Error('This Launchpad button changed. Select it again in Stream Deck.');
    const lanes=[tile.commands,tile.alternateCommands,...(tile.variants??[]).map(v=>v.commands)];
    const lane=behavior==='toggle'?(tile.next==='alternate'?1:Number(tile.next??0)):Number(gesture==='hold'||gesture==='up');
    if (!lanes[lane]?.length) throw new Error('Check the button actions in Lyv.');
    if (mode==='rehearsal' && lanes[lane].some(c=>c.type==='integration.run')) throw new Error('This button requires Live mode.');
    const base=endpoint(settings);
    const {actionToken}=await request(base+'/api/session');
    if (typeof actionToken!=='string' || !actionToken) throw new Error('Open Lyv and refresh the button list.');
    const result=await request(base+'/api/commands',{
      method:'POST',
      headers:{'Content-Type':'application/json','X-Lyv-Mode':mode,'X-Lyv-Action':actionToken},
      body:JSON.stringify({revision:state.revision,command:{type:'tile.press',boardId,tileId,gesture}}),
    });
    if (result.mode!==mode || !Number.isSafeInteger(result.revision)) throw new Error('Check the action in Lyv before pressing again.');
  }

  return {browse,press};
}
