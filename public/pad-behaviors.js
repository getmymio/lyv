export function bindMomentary(container, {selector, send, identity = button => button}) {
  const active = new Map();
  const heldButtons = new Set();
  const releasing = new Set();
  const canPress = button => !button.disabled && !button.closest('[inert]') && container.contains(button);

  function press(key, button) {
    const id = identity(button);
    if (active.has(key) || heldButtons.has(id) || !canPress(button)) return false;
    const held = {button,id,done:Promise.resolve().then(() => send(button,'down')).catch(() => false)};
    active.set(key,held);
    heldButtons.add(id);
    button.dataset.held = '';
    return true;
  }

  function release(key) {
    const held = active.get(key);
    if (!held) return false;
    active.delete(key);
    delete held.button.dataset.held;
    const finish = held.done.then(success => success !== false && send(held.button,'up')).finally(() => {
      releasing.delete(finish);
      heldButtons.delete(held.id);
    });
    releasing.add(finish);
    void finish.catch(() => {});
    return true;
  }

  const releaseAll = () => {
    active.forEach((_,key) => release(key));
    return Promise.allSettled(releasing);
  };
  container.addEventListener('pointerdown',event => {
    const button = event.target.closest(selector);
    if (button && event.isPrimary && event.button === 0) press('pointer:'+event.pointerId,button);
  });
  for (const eventName of ['pointerup','pointercancel']) document.addEventListener(eventName,event => {
    release('pointer:'+event.pointerId);
  },{capture:true});
  container.addEventListener('keydown',event => {
    const button = event.target.closest(selector);
    if (!button || event.repeat || !['Enter','Space'].includes(event.code)) return;
    if (press('key:'+event.code,button)) event.preventDefault();
  });
  document.addEventListener('keyup',event => {
    if (release('key:'+event.code)) event.preventDefault();
  });
  window.addEventListener('blur',releaseAll);
  window.addEventListener('hashchange',releaseAll);
  window.addEventListener('pagehide',releaseAll);
  document.addEventListener('visibilitychange',() => { if (document.hidden) releaseAll(); });
  return {press,release,releaseAll};
}

export function bindWakeLock(button,status) {
  button.hidden = typeof navigator.wakeLock?.request !== 'function';
  if (button.hidden) return;
  let wanted = false;
  let sentinel;
  let requesting = false;
  async function update() {
    button.setAttribute('aria-pressed',String(wanted));
    button.textContent = wanted ? 'Allow screen sleep' : 'Keep screen awake';
    if (!wanted) {
      await sentinel?.release();
      sentinel = undefined;
    } else if (!document.hidden && !requesting && (!sentinel || sentinel.released)) {
      requesting = true;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (wanted && !document.hidden) sentinel = next;
        else await next.release();
      }
      catch {
        if (wanted && status) { status.textContent = 'This browser could not keep the screen awake.'; status.hidden = false; }
      } finally { requesting = false; }
    }
  }
  button.addEventListener('click',() => { wanted = !wanted; void update(); });
  document.addEventListener('visibilitychange',() => { if (!document.hidden && wanted) void update(); });
  window.addEventListener('pagehide',() => { wanted = false; void update(); });
}
