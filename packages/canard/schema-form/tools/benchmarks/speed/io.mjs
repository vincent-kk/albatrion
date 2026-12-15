import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';

/** Hash a string or byte buffer without normalizing its bytes. */
export function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Read and hash one file. */
export function hashFile(path) {
  return digest(readFileSync(path));
}

/** Read a UTF-8 JSON artifact. */
export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Resolve a path and reject symlinks or resolution outside its archive. */
export function within(directory, path) {
  const actual = realpathSync(path);
  const suffix = relative(realpathSync(directory), actual);
  if (suffix === '..' || suffix.startsWith('..' + sep) || isAbsolute(suffix))
    throw new Error('Path escaped its archive: ' + path);
  return actual;
}
