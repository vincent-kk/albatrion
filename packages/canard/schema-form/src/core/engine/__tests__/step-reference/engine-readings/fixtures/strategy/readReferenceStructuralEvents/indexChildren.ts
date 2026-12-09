import type { Reading } from '../../../../types';

/**
 * Index direct live children by parent while retaining canonical tree order.
 * @param readings - Published reference occurrences, absent before the first mount.
 * @returns Ordered child addresses and lifetimes by parent address.
 */
export function indexChildren(readings: ReadonlyMap<string, Reading> | undefined) {
  const parents = new Map<string, [string, number][]>();
  for (const [path, { isLive, instance }] of readings ?? []) {
    if (!isLive || !path) continue;
    const parent = path.slice(0, path.lastIndexOf('/'));
    const children = parents.get(parent) ?? [];
    children.push([path, instance]);
    parents.set(parent, children);
  }
  return parents;
}
