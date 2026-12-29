import type { State } from '../../../../structures/state/types/state';
import { findLiveChild } from '../../../../structures/state/utils/address/findLiveChild';
import { isExtraKey } from '../../../../structures/state/utils/readings/isExtraKey';

/**
 * Tell whether an object that appeared with a protected key keeps it as its own: a rule that gives the object leaves it, and
 * a field of that name takes it only by showing.
 * @param state - The form the rule read.
 * @param id - The object.
 * @param held - What the object appeared with (`readHeldRecord`).
 * @param key - Any name.
 */
export const isHeldKey = (
  state: State,
  id: number,
  held: Readonly<Record<string, unknown>>,
  key: string,
): boolean =>
  isExtraKey(state, id, held, key) && findLiveChild(state, id, key) < 0;
