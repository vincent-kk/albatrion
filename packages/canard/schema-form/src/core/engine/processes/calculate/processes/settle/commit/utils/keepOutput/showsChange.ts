import { isEmptyOutput } from '../../../../../../../foundations/utils/projection/isEmptyOutput';
import type { State } from '../../../../../structures/state/types/state';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';
import { readPlace } from './readPlace';

/**
 * Tell from a few places alone that two outputs of one container differ: the values at one of them differ, and one of the
 * two is not empty, so an array that trims its end shows it as well.
 * @param state - The state; reads where the children stand.
 * @param children - The children whose value may have changed.
 * @param held - The earlier output of the container.
 * @param next - The output it has now.
 * @returns True when the outputs differ; false says nothing.
 */
export function showsChange(
  state: State,
  children: readonly number[],
  held: unknown,
  next: unknown,
): boolean {
  return children.some((child) => {
    const before = readPlace(state, child, held);
    const after = readPlace(state, child, next);
    const isShown = isFilled(before) || isFilled(after);
    return isShown && !isSameOutput(before, after);
  });
}

/** Tell whether an array keeps a value at its end. */
function isFilled(value: unknown): boolean {
  return value != null && !isEmptyOutput(value);
}
