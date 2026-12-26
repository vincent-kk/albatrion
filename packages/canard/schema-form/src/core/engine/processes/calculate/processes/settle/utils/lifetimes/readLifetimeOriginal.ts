import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { readOriginal } from '../../../../structures/state/utils/readings/readOriginal';

/**
 * Read the original through the place of a lifetime, which is known until the operation that ends it is published.
 * @param engineState - The engine state; reads the place of the lifetime.
 * @param state - The state whose load data owns the original of a bound lifetime.
 * @param ref - The published lifetime being read or retired.
 * @param previous - Whether to read the original before the current operation's load.
 * @returns The original portion.
 */
export function readLifetimeOriginal(engineState: EngineState, state: State, ref: number, previous = false): ModelValue {
  return readOriginal(state, engineState.idOf.get(ref)!, previous);
}
