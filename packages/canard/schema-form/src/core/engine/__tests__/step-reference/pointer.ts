import { OutsideReferenceError } from './OutsideReferenceError';

/**
 * Resolve an authored pointer to the canonical absolute spelling.
 * @param origin - Field or gate-host pointer for relative references.
 * @param path - Absolute or relative path using JSON Pointer escapes.
 * @returns An absolute pointer, with the empty string identifying the root.
 */
export function pointer(origin: string, path: string): string {
  if (path === '' || path === '#') return '';
  if (path.startsWith('#/')) return path.slice(1);
  if (path.startsWith('/')) return path;
  const tokens = origin === '' ? [] : origin.slice(1).split('/');
  for (const token of path.split('/')) {
    if (token === '.') continue;
    if (token === '..') {
      if (tokens.length === 0) throw new OutsideReferenceError('path: ' + path);
      tokens.pop();
    } else tokens.push(token);
  }
  return tokens.length > 0 ? '/' + tokens.join('/') : '';
}
