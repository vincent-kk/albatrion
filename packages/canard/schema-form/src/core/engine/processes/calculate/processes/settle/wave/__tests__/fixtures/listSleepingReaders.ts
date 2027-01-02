import { isDeepStrictEqual } from 'node:util';

import { isPlainObject } from '@winglet/common-utils/filter';

import {
  ARRAY,
  FLAG,
  GATE,
  LEAF,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { listWaitingConditions } from '../../../../../__tests__/fixtures/captureForm/listWaitingConditions';
import type { State } from '../../../../../structures/state/types/state';
import { isShownKind, readShownArgument } from './readShownArgument';

/** The instances of a form reached from its root, with the lists around each that show no list now. */
function* walkInstances(
  state: State,
  map = state.instanceMap[0]!,
  isShut = false,
): Generator<readonly [map: readonly number[], isShut: boolean]> {
  yield [map, isShut];
  for (const id of map.slice(0, state.template[map[0]!]!.count)) {
    if (state.instanceMap[id] !== map) {
      yield* walkInstances(state, state.instanceMap[id]!, isShut);
      continue;
    }
    if (state.kind[id] !== ARRAY) continue;
    const isClosed = !Array.isArray(readShownList(state, id));
    for (const row of state.items[id] ?? [])
      yield* walkInstances(state, state.instanceMap[row]!, isShut || isClosed);
  }
}

/** Read the list an address shows, as it was written where a field shows it. */
function readShownList(state: State, id: number): unknown {
  return state.live[id]
    ? state.stored[state.slot[id]!]
    : readShownArgument(state, id);
}

/** List what a rule reads: the arguments of the chosen formula, or those it was compiled with. */
function listReads(state: State, map: readonly number[], id: number): number[] {
  const local = state.local[id]!;
  const graph = state.template[id]!;
  // A selected flag has its own fixed argument list. Only a leaf chooses among formulas.
  if (state.kind[id] !== LEAF || !graph.selectedRules?.has(local))
    return graph.reads[local]!.map((read) => map[read]!);
  const facts = state.solved[map[state.selectionAt[id]!.occurrence]!];
  const chosen = isPlainObject(facts)
    ? (facts.derived as { reads?: readonly number[] } | undefined)
    : undefined;
  return (chosen?.reads ?? []).map((read) => map[read]!);
}

/** What a rule read last, by the rule and the occurrence of the argument. */
export type ReadArguments = ReadonlyMap<string, unknown>;

/** Walk the arguments of every rule of a form that is asked by what it reads. */
function* walkArguments(
  state: State,
): Generator<readonly [rule: number, read: number]> {
  for (const [map, isShut] of walkInstances(state)) {
    if (isShut) continue;
    const graph = state.template[map[0]!]!;
    for (const id of map.slice(0, graph.count)) {
      if (state.instanceMap[id] !== map) continue;
      const kind = state.kind[id]!;
      const isFormula =
        kind === LEAF && graph.formula[state.local[id]!] && state.live[id];
      if (!isFormula && ![GATE, SELECTION, FLAG].includes(kind)) continue;
      for (const read of listReads(state, map, id))
        if (isShownKind(state.kind[read]!)) yield [id, read];
    }
  }
}

/**
 * Read every argument from the snapshot, which the conditions read last. The rows of a list that does not show are left
 * out, because the conditions of a row are all asked when its list shows.
 * @param state - The state, before its snapshot changes.
 * @returns The arguments.
 */
export function readSnapshotArguments(state: State): ReadArguments {
  const snapshot = state.snapshot as FormReading;
  const read = new Map<string, unknown>();
  for (const [id, at] of walkArguments(state))
    read.set(id + ' ' + at, readShownArgument(snapshot, at));
  return read;
}

/**
 * List the rules that would sleep through a change: the form shows another value of an argument than they read last, and
 * no queue holds them.
 * @param state - The state with everything published.
 * @param last - What they read last.
 * @returns One line per sleeping rule.
 */
export function listSleepingReaders(
  state: State,
  last: ReadArguments,
): string[] {
  const { ruleQueue, flagQueue } = state.work;
  const conditions = new Set(listWaitingConditions(state.work));
  const isAsked = (id: number): boolean =>
    conditions.has(id) || ruleQueue.has(id) || flagQueue.has(id);
  const sleeping: string[] = [];
  for (const [id, at] of walkArguments(state)) {
    const key = id + ' ' + at;
    if (isAsked(id) || !last.has(key)) continue;
    const before = last.get(key);
    const now = readShownArgument(state, at);
    if (isDeepStrictEqual(before, now)) continue;
    const [rule, place] = [id, at].map(
      (each) => state.template[each]!.pointer[state.local[each]!],
    );
    sleeping.push(
      [
        rule,
        'reads',
        place,
        JSON.stringify(before),
        '->',
        JSON.stringify(now),
      ].join(' '),
    );
  }
  return sleeping;
}
