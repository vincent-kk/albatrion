import { isArray } from '@winglet/common-utils/filter';

import { K_NULL } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../structures/state/types/state';
import { isReservedName } from '../../../../../structures/state/utils/readings/isReservedName';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { divideRecord } from '../../../utils/install/divideRecord';
import { holdRow } from '../../../utils/install/holdRow';
import { placePortion } from '../../../utils/install/placePortion';
import { isDeclaredPlace } from './isDeclaredPlace';

/**
 * Divide loaded values by the declarations that apply. A value whose field has another type now is all its own: nothing
 * below it belongs to a field, and the rows of a list are the list's own. Declarations without a type in common, or with
 * null alone, all apply, so each has its fields below the value, though none shows. A value whose place no declaration offers stays whole for the branch it was
 * written under. A value the field took a default instead of is gone, and the default has its fields already.
 * @param state - The state; journals the records and the cleared sources.
 * @param form - The form that tells which declarations apply.
 * @param ids - Objects and lists the input brought.
 * @param read - Reads the conditions that offer a place or a name.
 */
export function divideLoaded(
  state: State,
  form: FormReading,
  ids: readonly number[],
  read: ReadDecision,
): void {
  for (const id of ids) {
    const source = state.stored[state.slot[id]];
    if (!matchesContainerKind(state.kind[id], source)) continue;
    if (!isDeclaredPlace(form, id, read)) continue;
    // The step's own choice, also below a place it takes away: a list that declares no rows shows the written ones itself.
    const facts = readSelection(state, id);
    const field = facts?.field ?? state.local[id];
    const sharesType = facts !== undefined && (facts.accept & ~K_NULL) !== 0;
    const isWhole =
      field >= 0 && field !== state.local[id] && sharesType;
    if (isWhole && isArray(source))
      state.items[id]!.forEach((row, index) =>
        holdRow(state, row, source[index]),
      );
    else if (isWhole) placePortion(state, id, { kind: 'whole', value: source });
    else divideRecord(state, id, (_, child) => isReservedName(form, child, read));
  }
}
