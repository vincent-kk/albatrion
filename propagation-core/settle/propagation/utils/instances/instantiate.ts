import { UNDO } from '../../constants/journalKinds';
import { ARRAY } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import { markSource } from '../cells/markSource';
import { markCreatedCells } from '../positions/markCreatedCells';
import { journalCall } from '../journal/journalCall';
import { registerExternalReaders } from './instantiate/utils/registerExternalReaders';

/**
 * Allocate one instance of a template graph and reset every column of its occurrences, reusing a freed range when
 * one exists; the range take and the external-reader registrations are journaled so an abort undoes them.
 *
 * @param form - the mounted form; its columns grow or are overwritten for the new range.
 * @param T - the template graph to instantiate.
 * @param enclosing - the enclosing instance's map, used to resolve `T.externals`; null for the form itself.
 * @param up - the parent occurrence of the instance root (an array for an item, -1 for the form).
 * @param depth0 - the nesting depth of the instance root's parent level, added to each template depth.
 * @returns the instance map: local index to occurrence id, with externals after the template's own count.
 */
export function instantiate(
  form: Form,
  T: Graph,
  enclosing: number[] | null,
  up: number,
  depth0: number,
): number[] {
  // A range freed by an earlier operation's retirement is taken first; the take is undone on abort.
  const free = form.freeRanges.get(T);
  const reused = free !== undefined && free.length > 0;
  const base = reused ? free!.pop()! : form.stored.length;
  if (reused) journalCall(form, UNDO, () => free!.push(base));
  const c = T.count;
  const map = new Array<number>(c + T.externals.length);
  for (let i = 0; i < c; i++) map[i] = base + i;
  for (let e = 0; e < T.externals.length; e++)
    map[c + e] = enclosing![T.externals[e]];
  for (let i = 0; i < c; i++) {
    const p = T.parent[i];
    const at = base + i;
    form.gen[at] = reused ? form.gen[at] + 1 : 0;
    form.pos[at] = -1;
    form.tmpl[at] = T;
    form.local[at] = i;
    form.inst[at] = map;
    form.rank[at] = T.rank[i];
    form.parent[at] = p >= 0 ? map[p] : i === 0 ? up : -1;
    form.depth[at] = depth0 + T.depth[i];
    form.kind[at] = T.kind[i];
    form.slot[at] = map[T.slot[i]];
    form.holder[at] = -1;
    form.holderOp[at] = -1;
    markSource(form, at);
    form.stored[at] = undefined;
    form.solved[at] = undefined;
    form.published[at] = undefined;
    form.twin[at] = null;
    form.live[at] = false;
    form.changedAt[at] = 0;
    form.queuedAt[at] = -1;
    form.builtAt[at] = -1;
    form.listedAt[at] = -1;
    form.forcedAt[at] = -1;
    form.appearedAt[at] = -1;
    form.markedAt[at] = -1;
    form.initialHeld[at] = false;
    form.original[at] = undefined;
    form.nodes[at] = undefined;
    form.listeners[at] = undefined;
    form.items[at] = T.kind[i] === ARRAY ? [] : undefined;
    form.members[at] = 0;
    form.itemsAt[at] = form.operation;
    form.extReaders[at] = undefined;
    form.watch[at] = undefined;
    form.chain[at] = undefined;
    form.rebindLevel[at] = Infinity;
    form.key[at] = undefined;
    form.loopRunAt[at] = -1;
    form.verifiedAt[at] = -1;
    form.seenValue[at] = undefined;
    form.seenLive[at] = false;
    form.touchedAt[at] = -1;
    form.firedCount[at] = 0;
    form.firedOp[at] = -1;
    form.flipOp[at] = -1;
    form.baseFlipAt[at] = -1;
    form.wasLive[at] = false;
    form.inLAt[at] = -1;
    form.extrasSrc[at] = undefined;
    form.extrasList[at] = null;
  }
  // Rule P1a: a position cell is created unbound and enqueued by its first rebind, at the next flush.
  markCreatedCells(form, T, base);
  registerExternalReaders(form, T, map, base);
  return map;
}
