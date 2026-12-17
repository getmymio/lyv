import {randomUUID} from 'node:crypto';
import {mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';

export function readMediaFile(file, fallback) {
  if (!file) return fallback;
  try { return JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return fallback;
}

export function writeMediaFile(file, value) {
  if (!file) return;
  mkdirSync(dirname(file), {recursive:true});
  const staged = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(staged, JSON.stringify(value, null, 2) + '\n', {flag:'wx', flush:true, mode:0o600});
    renameSync(staged,file);
  } finally { rmSync(staged,{force:true}); }
}
