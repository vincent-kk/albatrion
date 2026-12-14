import { hasOwnProperty } from '@/common-utils/libs/hasOwnProperty';
import { isSameValueZero } from '@/common-utils/libs/isSameValueZero';

import { VisitedPairs } from './compareGraph/VisitedPairs';
import { type Cursor, openCursor } from './compareGraph/openCursor';

/** Collection operations read internal slots, bypassing receiver overrides. */
const mapHas = Map.prototype.has;
const mapGet = Map.prototype.get;

/**
 * Compares a graph in depth-first order, suspending each container at its next child.
 * @param left - First value.
 * @param right - Second value.
 * @param omits - Object keys excluded at every level, or null for all keys.
 * @param stable - Whether to observe hidden keys, holes, and raw view bytes.
 * @returns Whether all observed state matches.
 */
export function compareGraph(
  left: unknown,
  right: unknown,
  omits: Set<PropertyKey> | null,
  stable: boolean,
): boolean {
  if (isSameValueZero(left, right)) return true;
  if (
    left === null ||
    right === null ||
    typeof left !== 'object' ||
    typeof right !== 'object'
  )
    return false;

  // A root back edge must short-circuit even before a pair index exists.
  const rootLeft = left;
  const rootRight = right;
  const root = openCursor(left, right, omits, stable);
  if (typeof root === 'boolean') return root;
  let cursor: Cursor | undefined = root;
  let parents: Cursor[] | undefined;
  let visited: VisitedPairs | undefined;
  while (cursor) {
    if (cursor.kind === 'keys') {
      const keys = cursor.keys;
      const leftObject = cursor.left;
      const rightObject = cursor.right;
      let index = cursor.index;
      for (; index < keys.length; index++) {
        const key = keys[index];
        if (omits?.has(key)) continue;
        if (!hasOwnProperty(rightObject, key)) return false;
        left = Reflect.get(leftObject, key);
        right = Reflect.get(rightObject, key);
        if (!isSameValueZero(left, right)) break;
      }
      if (index === keys.length) {
        cursor = parents?.pop();
        continue;
      }
      cursor.index = index + 1;
    } else if (cursor.kind === 'array') {
      if (!(cursor.index < cursor.length)) {
        cursor = parents?.pop();
        continue;
      }
      const index = cursor.index++;
      if (stable) {
        const hasIndex = index in cursor.left;
        if (hasIndex !== index in cursor.right) return false;
        if (!hasIndex) continue;
      }
      left = cursor.left[index];
      right = cursor.right[index];
      if (isSameValueZero(left, right)) continue;
    } else {
      const entry = cursor.entries.next();
      if (entry.done) {
        cursor = parents?.pop();
        continue;
      }
      const [key, value] = entry.value;
      if (!mapHas.call(cursor.right, key)) return false;
      left = value;
      right = mapGet.call(cursor.right, key);
      if (isSameValueZero(left, right)) continue;
    }

    if (
      left === null ||
      right === null ||
      typeof left !== 'object' ||
      typeof right !== 'object'
    )
      return false;
    if (left === rootLeft && right === rootRight) continue;
    visited ??= new VisitedPairs();
    if (visited.hasOrAdd(left, right)) continue;

    const child = openCursor(left, right, omits, stable);
    if (child === false) return false;
    if (child === true) continue;
    parents ??= [];
    parents.push(cursor);
    cursor = child;
  }
  return true;
}
