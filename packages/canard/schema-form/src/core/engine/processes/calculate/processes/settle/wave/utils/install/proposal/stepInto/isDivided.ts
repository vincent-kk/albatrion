import { OBJECT } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { closesFields } from '../../../../../../../structures/state/utils/readings/closesFields';
import { wasFieldName } from '../../../../../utils/install/wasFieldName';
import { findWaitingList } from '../../../structure/findWaitingList';

/**
 * Tell whether the fields of the form divide what an address keeps, so that a write at a step below it is one of its own. A leaf has no
 * fields, and none shows while the field shows a value whole (`closesFields`), unless that is a list which shows next. Below a field that does not show, an object is divided by
 * its names, and a list only at a row that a declaration gives a field: the others are the list's own. A row that waits to appear has no
 * fields in effect.
 * @param state - The form as the wave found it; read only.
 * @param id - The field.
 * @param step - The key or the position of the write.
 * @returns Whether the write goes on to an address of its own.
 */
export function isDivided(
  state: State,
  id: number,
  step: string | number,
): boolean {
  const isObject = state.kind[id] === OBJECT;
  if (state.live[id])
    return (
      ((isObject || state.items[id] !== undefined) && !closesFields(state, id)) ||
      findWaitingList(state, id) >= 0
    );
  if (state.kind[state.parent[id]] !== OBJECT) return false;
  if (typeof step === 'string') return isObject;
  const row = state.items[id]?.[step];
  return row !== undefined && wasFieldName(state, row);
}
