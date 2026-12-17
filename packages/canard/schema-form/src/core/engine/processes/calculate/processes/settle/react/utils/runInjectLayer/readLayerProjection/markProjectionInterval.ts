import {
  omitTrailingEmptyArray,
} from '@/schema-form/core/engine/foundations/utils/projection/omitTrailingEmptyArray';

import { ARRAY } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import { listChanged } from '../../../../utils/cells/listChanged';
import { markRuleTouched } from '../../../../utils/queue/markRuleTouched';

/**
 * Reach the subscribers at the positions a projection has exposed or hidden (MODEL 140, 266).
 * @param state - The completed solution at the observation boundary.
 * @param id - The changed array.
 * @param previous - Its earlier local value.
 * @param value - Its current local value.
 */
export function markProjectionInterval(state: State, id: number, previous: unknown, value: unknown): void {
  if (!state.template[id].trimmedOutputs?.has(state.local[id]) || state.kind[id] !== ARRAY || !Array.isArray(previous) || !Array.isArray(value)) return;
  const before = omitTrailingEmptyArray(previous).length;
  const after = omitTrailingEmptyArray(value).length;
  const items = state.items[id]!;
  for (let index = Math.min(before, after); index < Math.max(before, after) && index < items.length; index++) {
    listChanged(state, items[index]);
    markProjectedRules(state, items[index]);
  }
}

/** Reach handlers only through live subtrees that can contain a subscription. */
function markProjectedRules(state: State, id: number): void {
  const graph = state.template[id];
  const local = state.local[id];
  if (!state.live[id] || !graph.injectionReach?.has(local)) return;
  if (graph.injectionRules?.has(local)) markRuleTouched(state, id);
  if (state.kind[id] === ARRAY) for (const child of state.items[id]!) markProjectedRules(state, child);
  else for (const child of graph.children[local]) markProjectedRules(state, state.instanceMap[id][child]);
}
