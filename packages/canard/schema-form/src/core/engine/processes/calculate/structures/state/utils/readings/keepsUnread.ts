import { ARRAY, OBJECT } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { resolveLiveItem } from '../selections/resolveLiveItem';
import { isMisfit } from './isMisfit';

/**
 * Tell whether a field, or a live one below it, keeps a source it cannot read. A value that equals what the field shows
 * still ends such a source, which would show again once the type of its field changes.
 * @param state - The form; read only.
 * @param id - The field.
 * @returns Whether a whole value for the field changes something although it looks the same.
 */
export function keepsUnread(state: FormReading, id: number): boolean {
  if (!state.live[id]) return false;
  if (isMisfit(state, id)) return true;
  const map = state.contentMap[id];
  if (state.kind[id] === OBJECT)
    return state.contentTemplate[id].children[state.contentLocal[id]].some(
      (child) => keepsUnread(state, map[child]),
    );
  if (state.kind[id] !== ARRAY || !state.items[id]) return false;
  return state.items[id].some((row) =>
    keepsUnread(state, resolveLiveItem(state, row)),
  );
}
