import {html, section, title} from './ui.js';

let info;

export function mountPadSetup(container, {json,session,mode = 'rehearsal'}) {
  const panel = document.createElement('div');
  panel.className = 'stack';
  container.append(panel);
  const getInfo = () => json(`/api/pad?mode=${mode}`);
  let changing = false;
  let actionVersion = 0;
  let lastMarkup;
  function notice(message) {
    const status = panel.querySelector('[data-pad-setup-message]');
    if (status) status.textContent = message;
  }
  async function refresh() {
    if (!panel.isConnected) return;
    try {
      if (changing || document.hidden) return;
      const version = actionVersion;
      const next = await getInfo();
      if (version !== actionVersion || !panel.isConnected) return;
      info = next;
      render();
    } catch (error) {
      if (lastMarkup) notice(error.message);
      else panel.innerHTML = section('Phone and tablet Launchpad','<p>Lyv! could not load the private connection status. Retrying…</p>');
    } finally {
      if (panel.isConnected) setTimeout(refresh,4000);
    }
  }
  const change = async (action,address) => {
    if (changing) return;
    changing = true;
    actionVersion++;
    const buttons = [...panel.querySelectorAll('button:not([disabled])')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      info = await json('/api/pad',{method:'POST',headers:{'X-Lyv-Action':await session(),'X-Lyv-Mode':mode,'Content-Type':'application/json'},
        body:JSON.stringify({action,address})});
      render();
    } catch (error) { notice(error.message); }
    finally {
      changing = false;
      buttons.forEach(button => { button.disabled = false; });
    }
  };
  const render = () => {
    if (!panel.isConnected) return;
    const stamp = JSON.stringify(info);
    if (stamp === lastMarkup) return;
    lastMarkup = stamp;
    if (!info?.enabled) {
      panel.innerHTML = section('Phone and tablet Launchpad',
        (info?.addresses?.length ? `<form data-enable-pad><label>Wi-Fi address<select name="address">${info.addresses.map(address => `<option>${html(address)}</option>`).join('')}</select></label>
          <button class="small primary" type="submit">Enable on this network</button></form>` : '<p>Connect this computer to a private IPv4 network to pair a device.</p>') +
          '<p role="status" data-pad-setup-message></p>',{detail:`Use this option on trusted local Wi-Fi for ${title(mode)} controls.`});
      const form = panel.querySelector('[data-enable-pad]');
      if (form) form.onsubmit = event => { event.preventDefault(); void change('enable',form.elements.namedItem('address').value); };
      return;
    }
    const differentMode = info.mode && info.mode !== mode;
    const invitation = new URL(info.url);
    if (info.code) invitation.hash = new URLSearchParams({pair:info.code});
    panel.innerHTML = section('Phone and tablet Launchpad',`<p>Open <a href="${html(info.url)}" target="_blank" rel="noopener">${html(info.url)}</a> in your phone or tablet browser on the same local network as this computer.</p>
      ${differentMode ? `<p class="muted">This listener controls ${html(title(info.mode))}. <a href="/?mode=${info.mode==='live'?'live':'rehearsal'}#launchpad">Open ${html(title(info.mode))} Launchpad</a> to pair with it. To pair with ${html(title(mode))}, turn off device access and enable it in this mode.</p>` : ''}
      ${info.code && !differentMode ? `<label>One-time pairing link<input type="text" readonly value="${html(invitation.href)}" data-pad-pair-link></label>
        <div class="actions"><button type="button" class="small" data-copy-pad>Copy pairing link</button>
        <p class="muted">Or enter code <strong>${html(info.code)}</strong> on the device. Code expires at ${html(new Date(info.expiresAt).toLocaleTimeString([],{
          hour:'numeric',minute:'2-digit',
        }))}.</p></div>` : ''}
      <p>${info.paired ? `${info.paired} ${info.paired === 1 ? 'device' : 'devices'} paired.` : 'No active device.'}</p>
      <div class="actions"><button type="button" class="small primary" data-pair-pad${differentMode ? ' disabled' : ''}>${info.code ? 'Generate a new code' : 'Generate one-time code'}</button>
        <button type="button" class="small" data-disable-pad>Turn off device access</button></div>
      <p role="status" data-pad-setup-message></p>`,{detail:info.mode ? `${title(info.mode)} controls` : ''});
    panel.querySelector('[data-pair-pad]').onclick = () => void change('pair');
    panel.querySelector('[data-disable-pad]').onclick = () => void change('disable');
    const copy = panel.querySelector('[data-copy-pad]');
    if (copy) copy.onclick = async () => {
      try { await navigator.clipboard.writeText(invitation.href); notice('Pairing link copied.'); }
      catch {
        const input = panel.querySelector('[data-pad-pair-link]');
        input?.focus();
        input?.select();
        notice('Copy the selected link and open it on your device.');
      }
    };
  };
  if (info) render();
  else panel.innerHTML = section('Phone and tablet Launchpad','<p>Checking the private connection…</p>');
  void refresh();
}
