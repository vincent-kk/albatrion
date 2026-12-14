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
export function compareGraph(left: unknown, right: unknown, omits: Set<PropertyKey> | null, stable: boolean): boolean {
  const cursors: Cursor[] = [];
  const visited = new VisitedPairs();
  while (true) {
    if (!isSameValueZero(left, right)) {
      if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object')
        return false;

      if (!visited.hasOrAdd(left, right)) {
        const cursor = openCursor(left, right, omits, stable);
        if (cursor === false) return false;
        if (cursor !== true) cursors.push(cursor);
      }
    }

    let hasNext = false;
    while (cursors.length > 0) {
      const cursor = cursors[cursors.length - 1];
      if (cursor.kind === 'map') {
        const entry = cursor.entries.next();
        if (!entry.done) {
          const [key, value] = entry.value;
          if (!mapHas.call(cursor.right, key)) return false;
          left = value;
          right = mapGet.call(cursor.right, key);
          hasNext = true;
          break;
        }
      } else if (cursor.kind === 'array') {
        if (cursor.index < cursor.length) {
          const index = cursor.index++;
          if (stable) {
            const hasIndex = index in cursor.left;
            if (hasIndex !== (index in cursor.right)) return false;
            if (!hasIndex) continue;
          }
          left = cursor.left[index];
          right = cursor.right[index];
          hasNext = true;
          break;
        }
      } else if (cursor.index < cursor.keys.length) {
        const key = cursor.keys[cursor.index++];
        if (omits?.has(key)) continue;
        if (!hasOwnProperty(cursor.right, key)) return false;
        left = Reflect.get(cursor.left, key);
        right = Reflect.get(cursor.right, key);
        hasNext = true;
        break;
      }
      cursors.pop();
    }
    if (!hasNext) return true;
  }
}
