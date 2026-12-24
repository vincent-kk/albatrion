import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { hasTypeConflict } from '../../../../../structures/state/utils/readings/hasTypeConflict';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { divideRecord } from '../../../utils/install/divideRecord';
import { placePortion } from '../../../utils/install/placePortion';
import { isDeclaredPlace } from './isDeclaredPlace';

/**
 * Divide loaded values by the declarations that apply. A value whose field has another type now is all its own: nothing
 * below it belongs to a field. Declarations without a type in common all apply, so each has its fields below the value,
 * though none shows. A value whose place no declaration offers stays whole for the branch it was written under.
 * @param state - The state; journals the records and the cleared sources.
 * @param form - The form that tells which declarations apply.
 * @param ids - Objects and lists the input brought.
 */
export function divideLoaded(
  state: State,
  form: FormReading,
  ids: readonly number[],
): void {
  for (const id of ids) {
    if (!isDeclaredPlace(form, id)) continue;
    const field = readSelection(state, id)?.field ?? state.local[id];
    if (field >= 0 && field !== state.local[id] && !hasTypeConflict(state, id))
      placePortion(state, id, {
        kind: 'whole',
        value: state.stored[state.slot[id]],
      });
    else
      divideRecord(state, id, (_, child) => isReservedName(form, child));
  }
}
