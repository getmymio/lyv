import {badge, command, editor, html, row, rows, section} from './ui.js';
import {bindMomentary} from './pad-behaviors.js';

const holdDuration = 600;

function buttonMarkup(tile, owner, mode) {
  const behavior = tile.behavior ?? 'press';
  const key = owner.id+':'+tile.id;
  const data = `data-pad-tile="${html(tile.id)}" data-pad-owner="${html(owner.id)}" data-pad-behavior="${behavior}"`;
  const positions = [tile.primaryLabel || 'First option',tile.alternateLabel || 'Second option',...(tile.variants ?? []).map((option,index) => option.label || `Option ${index + 3}`)];
  const next = tile.next === 'alternate' ? 1 : Number(tile.next ?? 0);
  const current = behavior === 'toggle' ? [tile.commands,tile.alternateCommands,...(tile.variants ?? []).map(option => option.commands)][next] : tile.commands;
  const liveOnly = current?.some(action => action.type === 'integration.run');
  const holdLive = tile.alternateCommands?.some(action => action.type === 'integration.run');
  const description = behavior === 'toggle' ? 'Next · '+positions[next] : behavior === 'hold' ? 'Tap or hold' :
    behavior === 'momentary' ? 'Press / release' :
    `${tile.commands.length} ${tile.commands.length === 1 ? 'action' : 'actions'}`;
  return `<article class="pad-key">
    <button type="button" class="tile pad-trigger" ${data} data-pad-focus="${html(key)}"
      ${tile.shortcut ? `data-pad-shortcut="${html(tile.shortcut)}" aria-keyshortcuts="${html(tile.shortcut.toUpperCase())}"` : ''}${liveOnly && mode !== 'live' ? ' disabled' : ''}>
      <span>${html(description)}${tile.pinned ? ' · Pinned' : ''}${liveOnly || holdLive ? ' · Live' : ''}</span>
      <strong>${html(tile.label)}</strong>
      ${behavior === 'toggle' && positions.length > 2 ? `<span class="pad-dots" aria-label="Next option ${next + 1} of ${positions.length}">${positions.map((_,index) => `<i${index === next ? ' data-next' : ''}></i>`).join('')}</span>` : ''}
      ${tile.shortcut ? `<kbd>${html(tile.shortcut.toUpperCase())}</kbd>` : ''}
    </button>
    ${behavior === 'hold' ? `<button type="button" class="small quiet pad-alternate" ${data} data-pad-gesture="hold"${holdLive && mode !== 'live' ? ' disabled' : ''}
      data-pad-focus="${html(key+'-hold')}" aria-label="Hold action for ${html(tile.label)}">Hold action</button>` : ''}
  </article>`;
}

export function renderLaunchpad({show,mode},{compact = false, boardId = show.boardId} = {}) {
  const board = show.boards.find(item => item.id === boardId) ?? show.boards.find(item => item.id === show.boardId);
  const pinned = show.boards.flatMap(owner => owner.tiles.filter(tile => tile.pinned).map(tile => ({tile,owner})));
  const visible = board ? [...pinned,...board.tiles.filter(tile => !tile.pinned).map(tile => ({tile,owner:board}))] : [];
  const tiles = visible.length ? `<div class="tile-grid">${visible.map(({tile,owner}) => buttonMarkup(tile,owner,mode)).join('')}</div>`
    : '<p class="muted">Add a button to put your rehearsal controls within reach.</p>';
  const boardList = rows(show.boards.map(item => row(
    `<strong>${html(item.name)}</strong><p>${item.tiles.length} ${item.tiles.length === 1 ? 'button' : 'buttons'}</p>`,
    show.boardId === item.id ? badge('Active','good') :
      command('Open','board.select',{boardId:item.id},'small') + editor('Edit','board',item.id,'small'))), 'Create a board for your rehearsal controls.');
  if (compact) return `<label>Board<select data-popout-board aria-label="Board">${show.boards.map(item =>
    `<option value="${html(item.id)}"${item.id === board?.id ? ' selected' : ''}>${html(item.name)}</option>`).join('')}</select></label>${tiles}`;
  const popout = `<a href="/launchpad-popout.html${mode === 'live' ? '?mode=live' : ''}" class="button small quiet" target="lyv-launchpad" rel="noopener">Open desktop Launchpad ↗</a>`;
  return `<div class="layout">
    ${section(board?.name ?? 'Action board',tiles,{detail:'Tap a button or use its shortcut. Hold for 0.6 seconds to run a button’s hold action.',
      actions:popout + (board ? editor('Edit board','board',board.id,'small') : '')})}
    ${section('Boards',boardList,{detail:pinned.length ? 'Pinned buttons appear on every board.' : '',actions:editor('New board','board','','small')})}
  </div>`;
}

export function bindLaunchpad(container, execute) {
  let pointers = new WeakMap();
  const shortcuts = new Map();
  const find = event => event.target.closest?.('[data-pad-tile]');
  const run = (button, gesture) => execute({type:'tile.press',tileId:button.dataset.padTile,boardId:button.dataset.padOwner,gesture});
  const momentary = bindMomentary(container,{selector:'[data-pad-behavior="momentary"]',send:run,identity:button => button.dataset.padFocus});

  function resetPending() {
    pointers = new WeakMap();
    shortcuts.clear();
    for (const button of container.querySelectorAll('[data-held]')) delete button.dataset.held;
  }

  container.addEventListener('pointerdown',event => {
    const button = find(event);
    if (!button || !event.isPrimary || event.button !== 0 || button.dataset.padBehavior !== 'hold' || button.dataset.padGesture) return;
    pointers.set(button,{pointer:event.pointerId,started:performance.now()});
    button.dataset.held = '';
  });
  container.addEventListener('pointerup',event => {
    const button = find(event);
    const state = button && pointers.get(button);
    if (!state || state.pointer !== event.pointerId) return;
    delete button.dataset.held;
    state.completed = performance.now();
  });
  const cancel = event => {
    const button = find(event);
    if (!button || event.relatedTarget instanceof Node && button.contains(event.relatedTarget)) return;
    pointers.delete(button);
    delete button.dataset.held;
  };
  container.addEventListener('pointercancel',cancel);
  container.addEventListener('pointerout',cancel);
  container.addEventListener('contextmenu',event => {
    if (find(event)?.hasAttribute('data-held')) event.preventDefault();
  });
  container.addEventListener('click',event => {
    const button = find(event);
    if (!button || button.disabled || button.dataset.padBehavior === 'momentary') return;
    const press = pointers.get(button);
    pointers.delete(button);
    const long = event.detail > 0 && press?.completed && press.completed - press.started >= holdDuration;
    void run(button,button.dataset.padGesture === 'hold' || long ? 'hold' : 'tap');
  });
  document.addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || document.querySelector('dialog[open]') ||
        event.target.closest?.('input, textarea, select, [contenteditable], [role="textbox"]')) return;
    const key = event.key.toLowerCase();
    if (!/^[a-z0-9]$/u.test(key)) return;
    const button = container.querySelector(`[data-pad-shortcut="${key}"]`);
    if (!button || button.disabled || button.closest('[inert]')) return;
    event.preventDefault();
    if (button.dataset.padBehavior === 'momentary') {
      if (!event.repeat) momentary.press('shortcut:'+key,button);
      return;
    }
    if (event.repeat || shortcuts.has(key)) return;
    shortcuts.set(key,{button,started:performance.now()});
    if (button.dataset.padBehavior === 'hold') button.dataset.held = '';
  });
  document.addEventListener('keyup',event => {
    const key = event.key.toLowerCase();
    if (momentary.release('shortcut:'+key)) { event.preventDefault(); return; }
    const press = shortcuts.get(key);
    if (!press) return;
    shortcuts.delete(key);
    delete press.button.dataset.held;
    if (!container.contains(press.button) || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    const long = press.button.dataset.padBehavior === 'hold' && performance.now() - press.started >= holdDuration;
    void run(press.button,long ? 'hold' : 'tap');
  });
  window.addEventListener('blur',resetPending);
  window.addEventListener('hashchange',resetPending);
  return momentary.releaseAll;
}
