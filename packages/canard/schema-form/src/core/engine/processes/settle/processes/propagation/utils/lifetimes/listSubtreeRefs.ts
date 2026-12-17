import type { OccurrenceRef } from '../../../../structures/contract/types/formEngine';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { listSubtree } from './listSubtree';
import { toOccurrenceRef } from './toOccurrenceRef';
import { readRef } from './readRef';

/**
 * The lifetimes of a subtree in the layout before the operation, breadth-first; a field with none yet is skipped.
 * @param state - The engine state.
 * @param top - The top occurrence of the subtree.
 * @returns The refs, breadth-first.
 */
export function listSubtreeRefs(state: EngineState, top: number): OccurrenceRef[] {
  const refs: OccurrenceRef[] = [];
  for (const id of listSubtree(state.form!, top)) if (readRef(state, state.form!, id) >= 0) refs.push(toOccurrenceRef(state.refOf[id]));
  return refs;
}
