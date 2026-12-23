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
import { readGateFact } from './readGateFact';

/**
 * Read one argument of a condition. Unlike a formula, a condition reads what the form shows at an address, also where
 * no live field owns it.
 * @param state - The state after a publication.
 * @param at - The occurrence the argument is bound to.
 * @param raw - Whether the condition reads the admitted source of the address instead of its value.
 * @returns The value of the argument.
 */
export function readShownFact(state: FormReading, at: number, raw: boolean): unknown {
  if (state.kind[at] === KEY) return readOwnKey(state, at);
  const field = resolveField(state, at);
  if (field < 0) return readOutput(state, at);
  if (findLiveTwin(state, field) < 0) return readUnownedValue(state, field);
  return field === at ? readGateFact(state, at, raw) : readOutput(state, at);
}
/** Find the field an argument reads, through the position it addresses; -1 for anything that is no field. */
function resolveField(state: FormReading, at: number): number {
  if (state.kind[at] <= ARRAY) return at;
  return state.kind[at] === CELL ? (state.chain[at]?.at(-1) ?? -1) : -1;
}
