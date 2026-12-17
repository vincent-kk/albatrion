import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { readOriginal } from '../../../../structures/state/utils/readings/readOriginal';

/**
 * Read the original through the lifetime binding, including published diagnostic departures.
 * @param state - The binding table, where a restored-away row has no occurrence.
 * @param form - The form whose load data owns the original of a bound lifetime.
 * @param ref - The published lifetime being read or retired.
 * @param previous - Whether to read the original before the current operation's load.
 * @returns The original portion, or absence for a detached diagnostic lifetime.
 */
export function readLifetimeOriginal(state: EngineState, form: Form, ref: number, previous = false): ModelValue {
  const id = state.idOf[ref];
  return id < 0 ? undefined : readOriginal(form, id, previous);
}
