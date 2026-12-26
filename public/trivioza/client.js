export const mode = new URLSearchParams(location.search).get('mode') === 'rehearsal' ? 'rehearsal' : 'live';
let session;

async function request(url, init) {
  const response = await fetch(url, {cache:'no-store', ...init});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Lyv! could not complete the quiz action.');
  return data;
}

async function post(path, payload) {
  session ??= request('/api/session');
  try {
    const {actionToken} = await session;
    return await request('/api/trivioza'+path,{
      method:'POST',
      headers:{'Content-Type':'application/json','X-Lyv-Action':actionToken,'X-Lyv-Mode':mode},
      body:JSON.stringify(payload),
    });
  } catch (error) {
    session = undefined;
    throw error;
  }
}

export const readCatalog = () => request('/api/trivioza/catalog?mode='+mode);
export const control = (action,payload={}) => post('/control',{action,payload});
export const simulate = (user,text) => post('/simulate',{user,text});

export function connect(onState,onStatus) {
  let revision = -1;
  let online = false;
  let stream;
  let retry;
  const accept = (value, fresh = false) => {
    const state = value?.state ?? value;
    if (!state || (!fresh && state.revision <= revision)) return;
    revision = state.revision;
    onState(state);
  };
  function open() {
    stream = new EventSource('/trivioza/events?mode='+mode);
    stream.addEventListener('state',event => {
      const fresh = !online;
      if (fresh) {
        online = true;
        onStatus('online');
      }
      accept(JSON.parse(event.data),fresh);
    });
    stream.onerror = () => {
      online = false;
      onStatus(revision < 0 ? 'offline' : 'reconnecting');
      if (stream.readyState === EventSource.CLOSED) retry = setTimeout(open,2000);
    };
  }
  open();
  return {accept,stop() {
    clearTimeout(retry);
    stream.close();
  }};
}
