import type { FieldNodeRuntime } from '../../../../../structures/record';

/**
 * Let the observers of the form be called again, at the end of the outermost entry.
 * @param owners - Every runtime the entry passed through; an observer can rebuild the form
 * @returns Nothing; the next entry starts from no nested call
 */
export const releaseObserverLimit = <Self>(
  owners: Iterable<FieldNodeRuntime<Self>>,
): void => {
  for (const owner of owners) owner.isObserverLimitReached = undefined;
};
