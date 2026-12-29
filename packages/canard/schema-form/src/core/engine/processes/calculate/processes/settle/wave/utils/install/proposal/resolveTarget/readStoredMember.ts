import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLayoutTwin } from '../../../../../../../structures/state/utils/selections/findLayoutTwin';
import { readMember } from '../../../../../../../structures/state/utils/values/readMember';
import type { Declared } from './findDeclared';

/**
 * Read what the form has one step below a field no write of the wave has reached, as far as it tells an object from a list.
 * @param state - The form as the wave found it; read only.
 * @param holder - The field.
 * @param step - The key or the position.
 * @param declared - What declares the address of the step.
 * @returns The source of the field there, or the member the container itself holds; undefined where no such container stands.
 */
export function readStoredMember(
  state: State,
  holder: number,
  step: string | number,
  declared: Declared,
): unknown {
  const value = state.stored[state.slot[holder]];
  const isPosition = typeof step === 'number';
  if (!(isPosition ? isArray(value) : isPlainObject(value))) return undefined;
  if (typeof declared === 'number') return state.stored[state.slot[declared]];
  if (!isPosition) return readMember(value, step);
  const row = state.items[findLayoutTwin(state, holder, ARRAY)]?.[step];
  return row === undefined
    ? readMember(value, step)
    : state.ownRows[state.slot[row]];
}
