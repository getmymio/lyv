import {html, section, title} from './ui.js';
import qrcode from './vendor/qrcode-generator/qrcode.mjs';

const heading = 'Phone, tablet and PC Launchpad';

export function pairingInvitation(info, mode, now = Date.now()) {
  if (!info?.enabled || !info.code || !(info.expiresAt > now) || (info.mode && info.mode !== mode)) return null;
  const link = new URL(info.url);
  link.hash = new URLSearchParams({pair:info.code});
  const qr = qrcode(0,'M');
  qr.addData(link.href,'Byte');
  qr.make();
  return {href:link.href,manualCode:info.manualCode || info.code,
    svg:qr.createSvgTag({cellSize:5,title:'Scan to pair this device with Launchpad'})};
}

export function mountPadSetup(container, {json,session,mode = 'rehearsal'}) {
  const panel = document.createElement('div');
  panel.className = 'pad-setup';
  container.append(panel);
  const getInfo = () => json(`/api/pad?mode=${mode}`);
  let info, refreshTimer, expiryTimer;
  let changing = false;
  let actionVersion = 0;
  let lastMarkup;
  function notice(message,kind='message') {
    const status = panel.querySelector('[data-pad-setup-message]');
    if (status) {
      status.hidden = false;
      status.dataset.kind = kind;
      status.textContent = message;
    }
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
      if (lastMarkup) notice(error.message,'error');
      else panel.innerHTML = section(heading,'<p>Lyv! could not load the private connection status. Retrying…</p>');
    } finally {
      if (panel.isConnected) refreshTimer = setTimeout(refresh,4000);
    }
  }
  const change = async (action,address) => {
    if (changing) return;
    changing = true;
    actionVersion++;
    const buttons = [...panel.querySelectorAll('button:not([disabled])')];
    buttons.forEach(button => { button.disabled = true; });
    const payload = {action,address};
    if (action === 'pair') {
      payload.allowQuiz = panel.querySelector('[name="allowQuiz"]')?.checked === true;
      payload.allowAlerts = mode === 'live' && panel.querySelector('[name="allowAlerts"]')?.checked === true;
    }
    try {
      info = await json('/api/pad',{method:'POST',headers:{'X-Lyv-Action':await session(),'X-Lyv-Mode':mode,'Content-Type':'application/json'},
        body:JSON.stringify(payload)});
      render();
    } catch (error) { notice(error.message,'error'); }
    finally {
      changing = false;
      buttons.forEach(button => { button.disabled = false; });
    }
  };
  const render = () => {
    if (!panel.isConnected) return;
    if (info?.code && !(info.expiresAt > Date.now())) info = {...info,code:null,manualCode:null};
    const stamp = JSON.stringify(info);
    if (stamp === lastMarkup) return;
    lastMarkup = stamp;
    clearTimeout(expiryTimer);
    if (!info?.enabled) {
      panel.innerHTML = section(heading,
        (info?.addresses?.length ? `<form data-enable-pad><label>Local network address<select name="address">${info.addresses.map(address => `<option>${html(address)}</option>`).join('')}</select></label>
          <button class="small primary" type="submit">Enable and get a code</button></form>
          <p class="muted">Lyv! will announce mymio.local on this network until you turn off device access.</p>` : '<p>Connect this computer to a private IPv4 network to pair a device.</p>') +
          '<p hidden role="status" data-pad-setup-message></p>',{detail:`Connect on the same trusted network to control ${title(mode)}. Keep pairing codes off stream.`});
      const form = panel.querySelector('[data-enable-pad]');
      if (form) form.onsubmit = event => { event.preventDefault(); void change('enable',form.elements.namedItem('address').value); };
      return;
    }
    const differentMode = info.mode && info.mode !== mode;
    const invitation = pairingInvitation(info,mode);
    const displayUrl=info.friendlyUrl || info.url;
    const quizChecked=panel.querySelector('[name="allowQuiz"]')?.checked && !changing;
    const alertsChecked=panel.querySelector('[name="allowAlerts"]')?.checked && !changing;
    const showLink=panel.querySelector('details')?.open && !changing;
    const manual=invitation?.manualCode;
    const digits=manual && /^\d{8}$/.test(manual) ? `<span>${manual.slice(0,4)}</span><span>${manual.slice(4)}</span>` : html(manual);
    if (invitation) expiryTimer = setTimeout(render,Math.max(1,info.expiresAt-Date.now()+1));
    const access = ['Launchpad',info.allowQuiz && 'Trivioza',info.allowAlerts && mode==='live' && 'Yap! alerts'].filter(Boolean);
    panel.innerHTML = section(heading,`<div class="stack">
      ${differentMode ? `<p class="muted">Other devices currently control ${html(title(info.mode))}. <a href="/?mode=${info.mode==='live'?'live':'rehearsal'}#launchpad">Open ${html(title(info.mode))} Launchpad</a> to pair. To switch to ${html(title(mode))}, turn off device access and enable it here.</p>` :
      `<div class="pad-pairing">
        <div class="pad-manual">
          <div class="pad-address">
            <label>Open this address on the other device<input type="text" readonly value="${html(displayUrl)}" data-pad-url></label>
            <button class="small" type="button" data-copy-url>Copy address</button>
          </div>
          ${info.friendlyUrl ? `<p class="muted">If the name won't open, type <strong>${html(info.url)}</strong> instead.</p>` :
            info.discovery==='starting' ? '<p class="muted">Checking whether mymio.local is available. You can use this address now.</p>' :
            info.discovery==='conflict' ? '<p class="muted">Another device is using mymio.local. Use the address above.</p>' :
            info.discovery==='unavailable' ? '<p class="muted">Local name discovery is unavailable. Use the address above.</p>' : ''}
          ${invitation ? `<div class="pad-invite">
            <div data-pad-qr>${invitation.svg}</div>
            <div><p>Scan or enter this code</p><strong data-pad-manual>${digits}</strong>
              <p class="muted">Expires at ${html(new Date(info.expiresAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))}.</p>
              <p class="muted">Grants access to ${access.join(', ')}.</p></div>
          </div>
          <details${showLink?' open':''}><summary>One-time pairing link</summary>
            <div class="pad-address"><label>Private link<input type="text" readonly value="${html(invitation.href)}" data-pad-pair-link></label>
            <button type="button" class="small" data-copy-pad>Copy pairing link</button></div>
          </details>` : '<p class="muted">Generate a code for each device. Use the eight digits on a PC or scan the QR code with a phone.</p>'}
        </div>
        <div class="pad-access">
          <h3>Extra controls for the next code</h3>
          <label class="check"><input type="checkbox" name="allowQuiz" autocomplete="off"><span class="muted"><strong>Trivioza</strong>Open chat, lock answers, reveal, score and advance questions.</span></label>
          ${mode==='live' ? '<label class="check"><input type="checkbox" name="allowAlerts" autocomplete="off"><span class="muted"><strong>Yap!</strong>Pause, resume, mute and unmute alerts.</span></label>' : ''}
          ${invitation ? '<p class="muted">Generating a new code replaces this invitation.</p>' : ''}
          <button type="button" class="small primary" data-pair-pad>${invitation ? 'Generate a new code' : 'Generate one-time code'}</button>
        </div>
      </div>`}
      <p hidden role="status" data-pad-setup-message></p>
      <div class="pad-devices">
        <p class="muted">${info.paired ? `${info.paired} ${info.paired === 1 ? 'device' : 'devices'} paired.` : 'No active device.'}</p>
        <button type="button" class="small quiet danger" data-disable-pad>Turn off device access</button>
      </div></div>`,{detail:`${title(info.mode || mode)} controls require the same trusted network. Keep codes off stream.`});
    panel.querySelector('[data-pair-pad]')?.addEventListener('click',() => void change('pair'));
    if (quizChecked && !differentMode) panel.querySelector('[name="allowQuiz"]').checked=true;
    if (alertsChecked && !differentMode && mode==='live') panel.querySelector('[name="allowAlerts"]').checked=true;
    panel.querySelector('[data-disable-pad]').onclick = () => void change('disable');
    function copy(button,field,message) {
      const target = panel.querySelector(button);
      if (!target) return;
      const input = panel.querySelector(field);
      target.onclick = async () => {
        try { await navigator.clipboard.writeText(input.value); notice(message); }
        catch {
          input.focus();
          input.select();
          notice('Copy the selected link and open it on your device.');
        }
      };
    }
    copy('[data-copy-url]','[data-pad-url]','Network address copied.');
    copy('[data-copy-pad]','[data-pad-pair-link]','Pairing link copied.');
  };
  panel.innerHTML = section(heading,'<p>Checking the private connection…</p>');
  queueMicrotask(refresh);
  return () => {
    clearTimeout(refreshTimer);
    clearTimeout(expiryTimer);
    panel.remove();
  };
}
