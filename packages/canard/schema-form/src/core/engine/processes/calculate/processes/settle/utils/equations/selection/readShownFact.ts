import {
  ARRAY,
  CELL,
  KEY,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import { readOutput } from '../../../../../structures/state/utils/readings/readOutput';
import { readOwnKey } from '../../../../../structures/state/utils/readings/readOwnKey';
import { readUnownedValue } from '../../../../../structures/state/utils/readings/readUnownedValue';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Read one argument of an expression: what the form shows at an address, also where no live field owns it.
 * @param state - The state after a publication.
 * @param at - The occurrence the argument is bound to.
 * @param raw - Whether a condition reads the admitted source of the address instead of its value.
 * @returns The value of the argument.
 */
export function readShownFact(
  state: FormReading,
  at: number,
  raw: boolean,
): unknown {
  const kind = state.kind[at];
  if (kind === KEY) return readOwnKey(state, at);
  if (kind <= ARRAY) {
    const field = findLiveTwin(state, at);
    if (field < 0) return readUnownedValue(state, at);
    return raw ? state.stored[state.slot[field]] : readOutput(state, field);
  }
  const target = kind === CELL ? (state.chain[at]?.at(-1) ?? -1) : -1;
  return target >= 0 && findLiveTwin(state, target) < 0
    ? readUnownedValue(state, target)
    : readOutput(state, at);
}
