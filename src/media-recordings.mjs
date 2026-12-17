import {randomUUID} from 'node:crypto';
import {existsSync, renameSync, rmSync} from 'node:fs';
import {mkdir, open} from 'node:fs/promises';
import {join} from 'node:path';

import {readMediaFile, writeMediaFile} from './media-storage.mjs';
import {WorkspaceError} from './store.mjs';

const maximum = 128 * 1024 * 1024;
const maxArchive = 2 * 1024 * 1024 * 1024;
const deadline = 2 * 60 * 60_000;
const formats = {'video/webm':'webm','video/mp4':'mp4'};
const idPattern = /^[a-f0-9-]{36}$/u;
const fail = (status, message) => new WorkspaceError(status,message);

function actualFormat(header) {
  if (header.length >= 4 && header.readUInt32BE(0) === 0x1a45dfa3) return 'video/webm';
  if (header.length >= 12 && header.toString('ascii',4,8) === 'ftyp') return 'video/mp4';
  return '';
}

export function createMediaRecordings(directory, clock) {
  const index = directory ? join(directory,'index.json') : undefined;
  const initial = readMediaFile(index,{version:1,entries:[]});
  if (initial?.version !== 1 || !Array.isArray(initial.entries) || initial.entries.some(item =>
    !item || !idPattern.test(item.id) || !formats[item.mime] || !Number.isSafeInteger(item.bytes) || item.bytes < 1)) {
    throw new Error('Camera recordings data has an unsupported format.');
  }
  let entries = initial.entries;
  const pending = new Map();
  const active = new Set();
  const capturing = new Map();

  function cleanup() {
    for (const [id,{take}] of pending) if (clock() - take.requestedAt > deadline && !active.has(id)) {
      pending.delete(id);
      capturing.delete(id);
    }
  }

  function pathFor(take) {
    return join(directory,`${take.id}.${formats[take.mime]}`);
  }

  function start(slot, source) {
    cleanup();
    if (!directory) throw fail(503,'Camera recording storage is unavailable.');
    if (pending.size >= 12 || entries.length >= 80 || entries.reduce((sum,item) => sum+item.bytes,0) >= maxArchive) {
      throw fail(409,'Download and remove recordings before starting another.');
    }
    const take = {id:randomUUID(),name:slot.name,slotId:slot.id,source,requestedAt:clock()};
    pending.set(take.id,{take,guest:slot.guest});
    return take;
  }

  function begin(id, guest) {
    cleanup();
    const reservation = pending.get(id);
    if (!reservation || active.has(id)) throw fail(404,'Start the recording before capturing it.');
    if (!guest || reservation.guest !== guest || !guest.recordingAllowed || !guest.sources.has(reservation.take.source)) {
      throw fail(409,'Guest recording permission changed. Check the feed before recording.');
    }
    capturing.set(id,{guest,source:reservation.take.source});
  }

  function stopCapture(guest, source) {
    for (const [id,capture] of capturing) if (capture.guest === guest && (!source || capture.source === source)) capturing.delete(id);
  }

  function recording(id) {
    const take = entries.find(item => item.id === id);
    if (!take || !existsSync(pathFor(take))) throw fail(404,'This camera recording was not found.');
    return {...take,path:pathFor(take),filename:`lyv-${take.source}-${take.id.slice(0,8)}.${formats[take.mime]}`};
  }

  async function save(id, body, contentType, timing = {}) {
    cleanup();
    capturing.delete(id);
    const previous = entries.find(item => item.id === id);
    if (previous) return previous;
    const take = pending.get(id)?.take;
    if (!take) throw fail(404,'Start the recording before saving it.');
    if (active.has(id)) throw fail(409,'Wait for the first recording upload to finish.');
    const mime = typeof contentType === 'string' && contentType.split(';',1)[0].trim().toLowerCase();
    if (!formats[mime]) throw fail(415,'Save camera recordings as WebM or MP4.');
    const uploadedAt = clock();
    const start = Number(timing.startedAt);
    const end = Number(timing.endedAt);
    const startedAt = Number.isSafeInteger(start) && start >= take.requestedAt - 1000 && start <= uploadedAt ? start : take.requestedAt;
    const endedAt = Number.isSafeInteger(end) && end >= startedAt && end <= uploadedAt + 1000 ? end : uploadedAt;
    const staged = join(directory,`.${id}.${randomUUID()}.tmp`);
    let file, bytes = 0, header = Buffer.alloc(0);
    active.add(id);
    try {
      await mkdir(directory,{recursive:true});
      file = await open(staged,'wx',0o600);
      for await (const value of body) {
        const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value);
        bytes += chunk.length;
        if (bytes > maximum) throw fail(413,'This camera recording exceeds the 128 MiB limit.');
        if (header.length < 12) header = Buffer.concat([header,chunk.subarray(0,12-header.length)]);
        await file.writeFile(chunk);
      }
      if (actualFormat(header) !== mime) throw fail(415,'The recording does not match its WebM or MP4 format.');
      await file.sync();
      await file.close();
      file = undefined;
      if (entries.length >= 80 || entries.reduce((sum,item) => sum+item.bytes,bytes) > maxArchive) {
        throw fail(409,'Download and remove recordings before saving another.');
      }
      const item = {...take,mime,bytes,startedAt,endedAt,durationMs:endedAt-startedAt};
      const final = pathFor(item);
      renameSync(staged,final);
      try { writeMediaFile(index,{version:1,entries:[item,...entries]}); }
      catch (error) { rmSync(final,{force:true}); throw error; }
      entries = [item,...entries];
      pending.delete(id);
      return item;
    } catch (error) {
      if (error instanceof WorkspaceError) throw error;
      throw fail(507,'Lyv! could not save this camera recording. Check local storage and retry.');
    } finally {
      if (file) await file.close().catch(() => {});
      active.delete(id);
      try { rmSync(staged,{force:true}); } catch { /* Keep the original write error. */ }
    }
  }

  function remove(id) {
    const take = entries.find(item => item.id === id);
    if (!take) throw fail(404,'This camera recording was not found.');
    const rest = entries.filter(item => item.id !== id);
    try {
      writeMediaFile(index,{version:1,entries:rest});
      try { rmSync(pathFor(take),{force:true}); }
      catch (error) { writeMediaFile(index,{version:1,entries}); throw error; }
      entries = rest;
    } catch (error) { throw fail(507,'Lyv! could not remove this recording from local storage.'); }
  }

  return {enabled:Boolean(directory),list:() => [...entries], start, begin, stopCapture, slotFor(id) {
    return pending.get(id)?.take.slotId;
  }, finish(id) {
    capturing.delete(id);
  }, capturing(guest) {
    cleanup();
    return [...capturing.values()].some(capture => capture.guest === guest);
  }, cancel(id) {
    capturing.delete(id);
    if (!active.has(id)) pending.delete(id);
  }, recording, save, remove};
}
