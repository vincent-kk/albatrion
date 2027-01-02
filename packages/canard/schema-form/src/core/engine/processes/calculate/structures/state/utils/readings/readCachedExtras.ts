import type { FormReading } from '../../types/formReading';

/**
 * Read the cached classification only for the source and declaration that produced it.
 * @param state - The state whose output records undeclared keys by address.
 * @param id - The object occurrence whose declaration determines which keys are extra.
 * @param at - The object's address slot.
 * @returns Cached pairs, null for a classified record with no extras, or undefined when classification is stale.
 */
export function readCachedExtras(state: FormReading, id: number, at: number) {
  const cached = state.extrasSrc[at];
  if (cached && cached[0] === state.stored[at] && cached[1] === state.contentTemplate[id].childByKey[state.contentLocal[id]])
    return state.extrasList[at];
  return undefined;
}
