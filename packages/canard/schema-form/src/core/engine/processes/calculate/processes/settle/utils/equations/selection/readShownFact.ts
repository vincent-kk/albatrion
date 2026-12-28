import {
  ARRAY,
  GATE,
  KEY,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { readOwnKey } from '../../../../../structures/state/utils/readings/readOwnKey';
import { readUnownedValue } from '../../../../../structures/state/utils/readings/readUnownedValue';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSuppliedDecision } from '../../../../../structures/state/utils/selections/readSuppliedDecision';

/**
 * Read one argument of an expression: what the form shows at an address, also where no live field owns it.
 * @param state - The state after a publication.
 * @param at - The occurrence the argument is bound to.
 * @param suppliers - Matching decisions when several outer branches can supply this gate.
 * @returns The value of the argument.
 */
export function readShownFact(state: FormReading, at: number, suppliers?: readonly number[]): unknown {
  const kind = state.kind[at];
  // A decision belongs to the form the step makes, so every reader sees it as soon as it is made.
  if (kind === GATE)
    return suppliers ? readSuppliedDecision(suppliers, state.decisions) : state.decisions[at];
  if (kind === KEY) return readOwnKey(state, at);
  if (kind <= ARRAY) {
    const field = findLiveTwin(state, at);
    return field < 0 ? readUnownedValue(state, at) : readOutput(state, field);
  }
  return readOutput(state, at);
}
