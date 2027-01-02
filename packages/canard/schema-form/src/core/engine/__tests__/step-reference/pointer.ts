/**
 * Resolve an authored pointer to the canonical absolute spelling.
 * @param origin - Field or gate-host pointer for relative references.
 * @param path - Absolute or relative path using JSON Pointer escapes.
 * @param read - Respect missing ancestors for expression dependencies.
 * @returns An absolute pointer, or the parent operator when a read leaves the form.
 */
export function pointer(origin: string, path: string, read = false): string {
  if (path === '' || path === '#') return '';
  if (path.startsWith('#/')) return path.slice(1);
  if (path.startsWith('/')) return path;
  const tokens = origin === '' ? [] : origin.slice(1).split('/');
  for (const token of path.split('/')) {
    if (token === '.') continue;
    if (token === '..') {
      if (read && tokens.length === 0) return '..';
      tokens.pop();
    } else tokens.push(token);
  }
  return tokens.length > 0 ? '/' + tokens.join('/') : '';
}
