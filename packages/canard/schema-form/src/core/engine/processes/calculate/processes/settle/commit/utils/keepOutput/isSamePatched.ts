import { isArray } from '@winglet/common-utils/filter';

import type { State } from '../../../../../structures/state/types/state';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';
import { readPlace } from './readPlace';

/**
 * Tell whether two outputs of one container are equal by the places that were brought up to date between them
 * (`patchTwin`). Every other place holds what it did, so an array of the same length differs at one of them or nowhere.
 * @param state - The state; reads where the children stand.
 * @param patched - The children whose places were brought up to date since `held`.
 * @param held - The earlier output of the container, or the prefix it was trimmed to.
 * @param next - The output it has now, or the prefix it is trimmed to.
 * @returns Whether `held` may stand for `next`.
 */
export function isSamePatched(
  state: State,
  patched: readonly number[],
  held: unknown,
  next: unknown,
): boolean {
  if (!isArray(held) || !isArray(next)) return isSameOutput(held, next);
  return (
    held.length === next.length &&
    patched.every((child) =>
      isSameOutput(readPlace(state, child, held), readPlace(state, child, next)),
    )
  );
}
