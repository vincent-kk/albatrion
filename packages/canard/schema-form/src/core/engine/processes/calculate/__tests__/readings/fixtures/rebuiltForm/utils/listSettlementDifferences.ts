import { isDeepStrictEqual } from 'node:util';

import { captureInputEntry } from '../../../../../processes/settle/operate/utils/captureInputEntry';
import { discardInput } from '../../../../../processes/settle/operate/utils/discardInput';
import { settle } from '../../../../../processes/settle/operate/utils/settle';
import { beginOperation } from '../../../../../processes/settle/operate/utils/writes/beginOperation';
import { markRebind } from '../../../../../processes/settle/utils/positions/markRebind';
import { enqueue } from '../../../../../processes/settle/utils/queue/enqueue';
import {
  ARRAY,
  CELL,
  FLAG,
  GATE,
  LEAF,
  OBJECT,
  SELECTION,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../structures/graph/utils/isField';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import {
  type FormCapture,
  listFormDifferences,
} from '../../../../fixtures/captureForm';
import { listDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';

/** What a settlement decides and observes. */
const DECIDED = [
  'stored',
  'solved',
  'live',
  'key',
  'injectKey',
  'items',
  'members',
  'chain',
  'ownRows',
  'unplaced',
  'pos',
  'parent',
] as const;

/**
 * Run every rule, condition, position cell and layout decision of a settled form once more. A settled form gives the
 * same again, so whatever changes was not computed when what it reads changed. The input is discarded afterwards.
 * @param engineState - The engine state between two inputs; as it was after the call.
 * @param tree - The instances of its form.
 * @param before - The copy of the form.
 * @returns One line per entry that changed or that the discarded input left behind.
 */
export function listSettlementDifferences(
  engineState: EngineState,
  { ids }: InstanceTree,
  before: FormCapture,
): string[] {
  const state = engineState.state!;
  const entry = captureInputEntry(engineState);
  const kinds = state.kind.slice();
  const pointers = kinds.map((_, id) => readPointer(state, id));
  const differences: string[] = [];
  beginOperation(state);
  for (const id of ids) queueEverything(state, id);
  try {
    settle(state);
    differences.push(
      ...listDifference('occurrences', state.kind.length, kinds.length),
    );
    for (const name of DECIDED)
      for (const [id, held] of before.columns.get(name)!.entries()) {
        // A hidden formula forgets what it observed and observes again when it appears.
        if (name === 'key' && !state.live[id] && kinds[id] === LEAF) continue;
        differences.push(
          ...listDifference(
            name + ' settled again of ' + pointers[id],
            held,
            state[name][id],
          ),
        );
      }
  } catch (error) {
    differences.push('settled again: ' + String(error));
  }
  discardInput(engineState, entry);
  state.previousOriginals = state.injections = undefined;
  return [
    ...differences,
    ...listFormDifferences(engineState, before, isDeepStrictEqual).map(
      (line) => 'left by settling again: ' + line,
    ),
  ];
}

/** Put an occurrence on every work list its kind can be on. */
function queueEverything(state: State, id: number): void {
  const kind = state.kind[id]!;
  const graph = state.template[id]!;
  const local = state.local[id]!;
  const { handlerQueue, publishQueue, layoutQueue } = state.work;
  if (kind === CELL) markRebind(state, id, 1);
  if ([CELL, FLAG, GATE, SELECTION].includes(kind) || graph.formula[local])
    enqueue(state, id);
  if (graph.injectionRules?.has(local)) handlerQueue.add(id);
  if ((kind === OBJECT || kind === ARRAY) && graph.produced[local])
    publishQueue.add(id);
  if (isField(kind)) layoutQueue.add(id);
}

/** Name an occurrence by its place in the schema and its id. */
function readPointer(state: State, id: number): string {
  return state.template[id]!.pointer[state.local[id]!] + ' (' + id + ')';
}
