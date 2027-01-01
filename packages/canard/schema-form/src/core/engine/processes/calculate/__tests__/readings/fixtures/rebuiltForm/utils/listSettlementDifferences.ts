import { isDeepStrictEqual } from 'node:util';

import { captureInputEntry } from '../../../../../processes/settle/operate/utils/captureInputEntry';
import { closeInput } from '../../../../../processes/settle/operate/utils/closeInput';
import { discardInput } from '../../../../../processes/settle/operate/utils/discardInput';
import { enqueue } from '../../../../../processes/settle/utils/queue/enqueue';
import { settleWaves } from '../../../../../processes/settle/wave';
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
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import {
  type FormCapture,
  listFormDifferences,
} from '../../../../fixtures/captureForm';
import { copyEntry } from '../../../../fixtures/copyEntry';
import { listDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';
import { repeatInput } from './repeatInput';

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
 * Run the rules, conditions, position cells and layout decisions of a settled form once more, without what they
 * remember (`repeatInput`). A settled form gives the same again, so whatever changes was not computed, or not installed,
 * when what it reads changed. The input is discarded afterwards.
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
  repeatInput(state, ids);
  for (const id of ids) queueEverything(state, id);
  try {
    settleWaves(state);
    differences.push(
      ...listDifference('occurrences', state.kind.length, kinds.length),
    );
    for (const name of DECIDED)
      for (const [id, held] of before.columns.get(name)!.entries()) {
        // A hidden formula forgets what it observed and observes again when it appears.
        if (name === 'key' && !state.live[id] && kinds[id] === LEAF) continue;
        // A cell is read again for its first reader; until then it may hold a former value.
        if (name === 'solved' && kinds[id] === CELL && !hasRules(state, id))
          continue;
        differences.push(
          ...listDifference(
            name + ' settled again of ' + pointers[id],
            held,
            copyEntry(state[name][id]),
          ),
        );
      }
  } catch (error) {
    differences.push('settled again: ' + String(error));
  }
  discardInput(engineState, entry);
  closeInput(engineState);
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
  if (kind === CELL) state.rebinds.add(id);
  if ([CELL, FLAG, GATE, SELECTION].includes(kind) || graph.formula[local])
    enqueue(state, id);
  if (graph.injectionRules?.has(local)) handlerQueue.add(id);
  if ((kind === OBJECT || kind === ARRAY) && graph.produced[local])
    publishQueue.add(id);
  if (isField(kind)) layoutQueue.add(id);
}

/** Name an occurrence by the address of its instance, its place in the schema below that, and its id. */
function readPointer(state: State, id: number): string {
  const instance = readTypedPath(state, state.instanceMap[id]![0]!);
  const address = instance.map((segment) => '/' + segment).join('');
  const pointer = state.template[id]!.pointer[state.local[id]!];
  return address + pointer + ' (' + id + ')';
}

/** Tell whether a rule reads a position cell, from its own graph or from another instance. */
function hasRules(state: State, cell: number): boolean {
  const graph = state.template[cell]!;
  const inside = graph.readers[state.local[cell]!] ?? [];
  return inside.length > 0 || Boolean(state.extReaders[cell]?.size);
}
