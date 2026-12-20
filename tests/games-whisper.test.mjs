import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveService, requestProvider} from '../src/live-service.mjs';
import {twitch} from '../src/providers/twitch.mjs';

const token = 'fixture-token';
const recipient = '8877665544';
const message = 'Private test password 321051';
const scope = 'user:manage:whispers';
const privateData = /fixture-token|8877665544|321051/;

function mockAccount(t, scopes = [scope], respond = () => new Response(null,{status:204})) {
  const sends = [];
  const transport = async (url, options) => {
    switch (url.pathname) {
      case '/oauth2/validate':
        return Response.json({user_id:'123',client_id:'fixture-app',login:'studio',scopes});
      case '/helix/users':
        return Response.json({data:[{id:'123',display_name:'Studio'}]});
      case '/helix/streams':
        return Response.json({data:[]});
      case '/helix/whispers':
        sends.push({url,options});
        return respond(options);
      default:
        throw new Error('Unexpected provider route');
    }
  };
  const request = (url,options) => requestProvider(url,options,transport);
  const live = createLiveService({providers:{twitch},request});
  t.after(() => live.close());
  return {live,sends,request};
}

test('only the private Twitch path can send a password, with no live activity or receipts', async t => {
  const {live,sends} = mockAccount(t);
  assert.equal(live.canWhisper(),false);
  await assert.rejects(live.whisper(recipient,message),{status:409});
  await live.connect('twitch',{token});
  live.recap('start','Games');
  assert.equal(live.canWhisper(),true);
  assert.ok(!live.snapshot().providers[0].capabilities.includes('whisper'));
  await assert.rejects(live.execute('twitch','whisper',{authorId:recipient,text:message},'demo'),{status:409});
  assert.equal(sends.length,0);
  assert.equal(await live.whisper(recipient,message),undefined);
  assert.equal(sends.length,1);
  const [{url,options}] = sends;
  assert.equal(url.href,'https://api.twitch.tv/helix/whispers?from_user_id=123&to_user_id='+recipient);
  assert.equal(options.method,'POST');
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.get('Authorization'),'Bearer '+token);
  assert.equal(options.headers.get('Client-Id'),'fixture-app');
  assert.equal(options.headers.get('Content-Type'),'application/json');
  assert.deepEqual(JSON.parse(options.body),{message});
  assert.equal(live.output(),null);
  assert.equal(live.snapshot().activity.totals.posts,0);
  live.recap('finish');
  assert.doesNotMatch(JSON.stringify(live.snapshot()),privateData);
  await live.disconnect('twitch');
  assert.equal(live.canWhisper(),false);
  await assert.rejects(live.whisper(recipient,message),{status:409});
  assert.equal(sends.length,1);
});

test('read-only whisper scope, invalid recipients and unsafe message lengths fail before sending', async t => {
  const unscoped = mockAccount(t,['user:read:whispers','user:write:chat']);
  await unscoped.live.connect('twitch',{token});
  assert.equal(unscoped.live.canWhisper(),false);
  await assert.rejects(unscoped.live.whisper(recipient,message),{status:409});
  assert.equal(unscoped.sends.length,0);
  const {live,sends} = mockAccount(t);
  await live.connect('twitch',{token});
  for (const [id,body] of [['123',message],['0123',message],['@viewer',message],
    [recipient,'  '],[recipient,'x'.repeat(501)],[recipient,'two\nlines']]) {
    await assert.rejects(live.whisper(id,body),{status:422});
  }
  assert.equal(sends.length,0);
});

test('whisper rejections never echo upstream details, post publicly or disconnect working chat', async t => {
  let status;
  const {live,sends} = mockAccount(t,[scope,'user:write:chat'],() =>
    Response.json({code:message,error:recipient},{status}));
  await live.connect('twitch',{token});
  for (status of [403,429,200,401]) {
    assert.equal(live.canWhisper(),true);
    await assert.rejects(live.whisper(recipient,message),error => {
      assert.equal(error.status,status === 200 ? 502 : status);
      assert.doesNotMatch(error.message+JSON.stringify(error),privateData);
      return true;
    });
  }
  assert.equal(live.canWhisper(),false);
  assert.ok(live.snapshot().providers[0].capabilities.includes('reply'));
  assert.doesNotMatch(JSON.stringify(live.snapshot()),privateData);
  assert.equal(sends.length,4);
});

test('hourly validation removes a revoked private scope', async t => {
  const scopes = [scope];
  const {request,sends} = mockAccount(t,scopes);
  let now = 0;
  const ctx = {now:()=>now,request,emit:()=>{}};
  const session = await twitch.connect({token},ctx);
  t.after(() => twitch.close(session));
  assert.equal(twitch.canWhisper(session),true);
  scopes.pop();
  now += 3600000;
  await twitch.poll(session,ctx);
  assert.equal(twitch.canWhisper(session),false);
  await assert.rejects(twitch.whisper(session,recipient,message,ctx),{status:409});
  assert.equal(sends.length,0);
});

test('disconnect aborts a pending whisper and ignores any late acknowledgement', async t => {
  const late = Promise.withResolvers();
  const {live,sends} = mockAccount(t,[scope],() => late.promise);
  await live.connect('twitch',{token});
  const pending = live.whisper(recipient,message);
  await live.disconnect('twitch');
  assert.equal(sends[0].options.signal.aborted,true);
  late.resolve(new Response(null,{status:204}));
  await assert.rejects(pending,{status:409});
  assert.doesNotMatch(JSON.stringify(live.snapshot()),privateData);
});
