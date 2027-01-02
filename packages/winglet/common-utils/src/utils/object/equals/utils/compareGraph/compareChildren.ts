import { isSameValueZero } from '@/common-utils/libs/isSameValueZero';

import { VisitedPairs } from './VisitedPairs';
import { advanceKeys } from './advanceKeys';
import { type Cursor, openCursor } from './openCursor';

/** Collection operations read internal slots, bypassing receiver overrides. */
const mapHas = Map.prototype.has;
const mapGet = Map.prototype.get;

/**
 * Visits child pairs in depth-first order, resuming each parent after its child.
 * @param root - Cursor opened after the initial pair passed its shape checks.
 * @param rootLeft - Left root for detecting back edges.
 * @param rootRight - Right root paired with the left root.
 * @param omits - Object keys to skip at every depth, or null to compare all.
 * @param stable - Whether to observe hidden keys, holes, and raw view bytes.
 * @returns Whether every observed child pair matches.
 */
export function compareChildren(
  root: Cursor,
  rootLeft: object,
  rootRight: object,
  omits: Set<PropertyKey> | null,
  stable: boolean,
): boolean {
  let left: unknown;
  let right: unknown;
  let cursor: Cursor | undefined = root;
  let parents: Cursor[] | undefined;
  let firstLeft: object | undefined;
  let firstRight: object | undefined;
  let secondLeft: object | undefined;
  let secondRight: object | undefined;
  let thirdLeft: object | undefined;
  let thirdRight: object | undefined;
  let visited: VisitedPairs | undefined;
  while (cursor) {
    if (cursor.kind === 'keys') {
      if (cursor.nextLeft === undefined) {
        const next = advanceKeys(
          cursor.left,
          cursor.right,
          cursor.keys,
          omits,
          cursor.index,
        );
        if (next === false) return false;
        if (next === true) {
          cursor = parents?.pop();
          continue;
        }
        cursor = next;
      }
      left = cursor.nextLeft;
      right = cursor.nextRight;
      cursor.nextLeft = undefined;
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
    // Keep these pairs local even after allocating the index for larger graphs.
    if (
      (left === rootLeft && right === rootRight) ||
      (left === firstLeft && right === firstRight) ||
      (left === secondLeft && right === secondRight) ||
      (left === thirdLeft && right === thirdRight)
    )
      continue;
    if (firstLeft === undefined) {
      firstLeft = left;
      firstRight = right;
    } else if (secondLeft === undefined) {
      secondLeft = left;
      secondRight = right;
    } else if (thirdLeft === undefined) {
      thirdLeft = left;
      thirdRight = right;
    } else {
      visited ??= new VisitedPairs(firstLeft);
      if (visited.hasOrAdd(left, right)) continue;
    }

    const child = openCursor(left, right, omits, stable);
    if (child === false) return false;
    if (child === true) continue;
    parents ??= [];
    parents.push(cursor);
    cursor = child;
  }
  return true;
}
