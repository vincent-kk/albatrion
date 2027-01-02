import type { FormReading } from '../../types/formReading';
import { readSelection } from '../selections/readSelection';

/**
 * Tell whether a field that does not show although its parent does is hidden by its own `active`. Its value is then
 * nobody else's. An address that no declaration in effect offers, or that the parent had no room for, is no field: what
 * stands there belongs to the parent. The declarations that applied when the form was read count, not the ones being
 * decided from it.
 * @param state - The form.
 * @param id - An occurrence at the address, not live, below a live parent.
 * @returns Whether a field owns the address.
 */
export function isHiddenField(state: FormReading, id: number): boolean {
  const facts = readSelection(state, id);
  if (!facts) return state.template[id].ownGate[state.local[id]] >= 0;
  return facts.selections.some(({ gates }) =>
    gates.some((gate) => gate.decidesField !== undefined),
  );
}
