import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { readOriginal } from '../../../../structures/state/utils/readings/readOriginal';

/**
 * Read the original through the lifetime binding, including published diagnostic departures.
 * @param engineState - The binding table, where a restored-away row has no occurrence.
 * @param state - The state whose load data owns the original of a bound lifetime.
 * @param ref - The published lifetime being read or retired.
 * @param previous - Whether to read the original before the current operation's load.
 * @returns The original portion, or absence for a detached diagnostic lifetime.
 */
export function readLifetimeOriginal(engineState: EngineState, state: State, ref: number, previous = false): ModelValue {
  const id = engineState.idOf.get(ref)!;
  return id < 0 ? undefined : readOriginal(state, id, previous);
}
