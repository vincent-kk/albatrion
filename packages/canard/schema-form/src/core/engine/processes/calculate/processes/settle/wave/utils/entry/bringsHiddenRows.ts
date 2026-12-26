import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';

/**
 * Tell whether the input wrote rows to an address that is not live. Such rows arrive only once their list is shown, and
 * their conditions still read the form as it was before anything of the input appeared. They need a copy of that form to
 * show together with their list: without one, the rows a list brings as it appears wait for the next step.
 * @param state - The state after the input was installed; reads `parked`.
 * @returns Whether some parked value holds a row.
 */
export function bringsHiddenRows(state: State): boolean {
  for (const { value } of state.work.parked.values())
    if (holdsRow(value)) return true;
  return false;
}
/** Tell whether a value is a list with a row or has one below it. */
function holdsRow(value: unknown): boolean {
  if (isArray(value)) return value.length > 0;
  return isPlainObject(value) && Object.values(value).some(holdsRow);
}
