import { UNDO } from '../../constants/journalKinds';
import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import { markCreatedCells } from '../positions/markCreatedCells';
import { journalCall } from '../journal/journalCall';
import { readOccurrenceBinding } from '../address/readOccurrenceBinding';
import { registerExternalReaders } from './instantiate/utils/registerExternalReaders';

import { mountCoordinateColumns } from './instantiate/utils/mountCoordinateColumns';
import { initializeOccurrences } from './instantiate/utils/initializeOccurrences';

/**
 * Allocate one instance of a template graph and reset every column of its occurrences, reusing a freed range when
 * one exists; the range take and the external-reader registrations are journaled so an abort undoes them.
 *
 * @param form - the mounted form; its columns grow or are overwritten for the new range.
 * @param T - the template graph to instantiate.
 * @param enclosing - the enclosing instance's map, used to resolve `T.externals`; null for the form itself.
 * @param up - the parent occurrence of the instance root (an array for an item, -1 for the form).
 * @param depth0 - the nesting depth of the instance root's parent level, added to each template depth.
 * @param heldRoot - A reserved property root already bound in its parent region.
 * @returns the instance map: local index to occurrence id, with externals after the template's own count.
 */
export function instantiate(
  form: Form,
  T: Graph,
  enclosing: number[] | null,
  up: number,
  depth0: number,
  heldRoot?: number,
): number[] {
  // A range freed by an earlier operation's retirement is taken first; the take is undone on abort.
  const free = form.freeRanges.get(T);
  const reused = free !== undefined && free.length > 0;
  const base = reused ? free!.pop()! : form.stored.length;
  if (reused) journalCall(form, UNDO, () => free!.push(base));
  const c = T.count;
  const map = new Array<number>(c + T.externals.length);
  const prefix = heldRoot === undefined ? 0 : 1;
  if (heldRoot !== undefined) map[0] = heldRoot;
  for (let i = prefix; i < c; i++) map[i] = base + i - prefix;
  for (let e = 0; e < T.externals.length; e++)
    if (T.externals[e] >= 0) map[c + e] = T.rootExternals?.get(e) ?? enclosing![T.externals[e]];
  if (enclosing !== null) mountCoordinateColumns(form, T, map, prefix);
  initializeOccurrences(form, T, map, prefix, up, depth0, reused);
  for (const [external, binding] of T.recursiveReads ?? [])
    map[c + external] = readOccurrenceBinding(form, map, binding).anchor;
  // Rule P1a: a position cell is created unbound and enqueued by its first rebind, at the next flush.
  markCreatedCells(form, T, map);
  registerExternalReaders(form, T, map);
  return map;
}
