// Bind only the focused fighting surface. Never intercept chat or app shortcuts.
const keys = new Map([
  ['ArrowUp','up'],['ArrowDown','down'],['ArrowLeft','left'],['ArrowRight','right'],
  ...[...'ASDFGQER'].map(k=>['Key'+k,k.toLowerCase()])
]);

export function bindBossKeys(element, send) {
  const doc=element.ownerDocument, held=new Set(), off=[];
  let timer;
  const emit=press=>send({held:[...held],press});
  function release(){
    clearInterval(timer);
    timer=null;
    if (held.size) {held.clear();emit(null);}
  }
  function onKey(event){
    if (doc.activeElement!==element || event.target!==element) return;
    const down=event.type==='keydown', k=keys.get(event.code);
    if (down && (event.isComposing||event.ctrlKey||event.metaKey||event.altKey)) return;
    if (down && event.code==='Escape') {event.preventDefault();element.blur();return;}
    if (!k) return;
    event.preventDefault();
    if (!down) {
      if (held.delete(k)) emit(null);
      if (!held.size) release();
    } else if (!event.repeat && !held.has(k)) {
      held.add(k);
      emit(k);
      timer??=setInterval(()=>emit(null),180);
    }
  }
  function listen(target,name,handler){target.addEventListener(name,handler);off.push(()=>target.removeEventListener(name,handler));}
  listen(element,'keydown',onKey);
  listen(element,'keyup',onKey);
  listen(element,'blur',release);
  listen(doc.defaultView,'blur',release);
  listen(doc,'visibilitychange',()=>{if(doc.hidden)release();});
  return ()=>{off.forEach(fn=>fn());release();};
}
