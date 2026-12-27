import type { State } from '../../../../structures/state/types/state';

/**
 * Tell whether `enqueueReaders` has anything to queue for an occurrence, so a comparison made only for its readers can be
 * left out.
 * @param state - The state; reads the readers of the template and those registered from other instances.
 * @param id - An occurrence id.
 * @returns Whether something reads it.
 */
export function hasReaders(state: State, id: number): boolean {
  return (
    (state.template[id].readers[state.local[id]]?.length ?? 0) > 0 ||
    (state.extReaders[id]?.size ?? 0) > 0
  );
}
