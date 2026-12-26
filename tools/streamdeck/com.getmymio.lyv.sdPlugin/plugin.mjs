import {pathToFileURL} from 'node:url';
import {createOperator} from './operator.mjs';

export const actionId='com.getmymio.lyv.run';

export function createController({send,operator=createOperator(),clock=Date.now}) {
  const pressed=new Map();
  let writes=Promise.resolve();
  const feedback=(context,payload)=>send({event:'sendToPropertyInspector',context,action:actionId,payload});
  function submit(context,key,gesture) {
    const {settings}=key;
    const queued=clock();
    // The revision belongs to the whole workspace. Read a fresh one after the previous press.
    writes=writes.then(async()=>{
      if (gesture==='up' && !key.applied) return;
      if (gesture!=='up' && clock()-queued>2500) throw new Error('Key press expired while waiting for Lyv.');
      await operator.press(settings,gesture);
      if (gesture==='down') key.applied=true;
      if (gesture!=='down') send({event:'showOk',context});
      feedback(context,{message:'Lyv confirmed '+settings.label+'.'});
    }).catch(error=>{
      send({event:'showAlert',context});
      feedback(context,{message:error.message,error:true});
    });
    return writes;
  }
  function release(context,disappeared=false) {
    const key=pressed.get(context);
    if (!key) return;
    pressed.delete(context);
    clearTimeout(key.timeout);
    if (key.settings.behavior==='momentary') return submit(context,key,'up');
    if (!disappeared && key.settings.behavior==='hold')
      return submit(context,key,clock()-key.at>=600?'hold':'tap');
  }
  async function handle({event,action,context,payload={}}) {
    if (action!==actionId || typeof context!=='string') return;
    const settings=payload.settings??{};
    if (event==='sendToPlugin' && payload.kind==='browse') {
      const id=payload.id;
      try {feedback(context,{id,boards:await operator.browse({mode:payload.mode,port:payload.port})});}
      catch (error) {feedback(context,{id,error:true,message:error.message});}
    }
    if (event==='willAppear' || event==='didReceiveSettings') {
      const name=String(settings.label??'').replace(/[\r\n]+/g,' ').slice(0,12);
      const title=name?((settings.mode==='live'?'LIVE':'TEST')+'\n'+name):'Set up';
      send({event:'setTitle',context,payload:{title}});
    }
    if (event==='keyDown' && !pressed.has(context)) {
      if (!settings.tileId || payload.isInMultiAction) {
        send({event:'showAlert',context});
        return;
      }
      const timeout=setTimeout(()=>release(context,true),30000);
      timeout.unref();
      const key={settings,at:clock(),timeout,applied:false};
      pressed.set(context,key);
      if (settings.behavior!=='hold') return submit(context,key,settings.behavior==='momentary'?'down':'tap');
    }
    if (event==='keyUp') return release(context);
    if (event==='willDisappear') return release(context,true);
  }
  return {handle,close:()=>Promise.all([...pressed.keys()].map(context=>release(context,true)))};
}

export function register(args,Socket=WebSocket) {
  const read=key=>args.includes(key)?args[args.indexOf(key)+1]:null;
  const port=Number(read('-port'));
  const uuid=read('-pluginUUID');
  if (!uuid || read('-registerEvent')!=='registerPlugin' || !Number.isInteger(port) || port<1 || port>65535)
    throw new Error('Open this plugin from Stream Deck.');
  const socket=new Socket('ws://127.0.0.1:'+port);
  const send=message=>{if(socket.readyState===1)socket.send(JSON.stringify(message));};
  const controller=createController({send});
  socket.addEventListener('open',()=>send({event:'registerPlugin',uuid}));
  socket.addEventListener('message',({data})=>{
    let message;
    try {message=JSON.parse(data);} catch {return;}
    if (message?.event) void controller.handle(message);
  });
  socket.addEventListener('close',()=>void controller.close());
  return socket;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) register(process.argv.slice(2));
