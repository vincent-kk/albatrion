import { keepTrimmedArray } from '../../../../../../foundations/utils/projection/keepTrimmedArray';
import type { State } from '../../../../structures/state/types/state';
import { projectOutput } from '../../../../structures/state/utils/readings/projectOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { isSamePatched } from './keepOutput/isSamePatched';
import { readHeldPlace } from './keepOutput/readHeldPlace';
import { readShownOutput } from './keepOutput/readShownOutput';

/**
 * Let a container that got an equal value show the object that stands at its place, so an equal value is the same object for
 * the field, for the output around it and between inputs. An array that trims its end keeps the object of what is left, and
 * the array itself where nothing is trimmed.
 * @param state - The state at commit; the new value is solved and not yet published. Changes `solved`, which the caller has
 *   journaled.
 * @param id - A live container, before the container around it is built.
 * @param patched - The children whose places alone were brought up to date since the published output, which alone can
 *   differ; null for a value built in full.
 */
export function keepOutput(
  state: State,
  id: number,
  patched: readonly number[] | null,
): void {
  const value = state.solved[id];
  const published = state.published[id];
  if (value === published) return;
  // What stands at the place of a container without an output of its own is no earlier output of it.
  const isSame = (held: unknown, next: unknown): boolean =>
    patched === null || published === undefined
      ? isSameOutput(held, next)
      : isSamePatched(state, patched, held, next);
  if (isSame(published, value)) {
    state.solved[id] = published;
    return;
  }
  const output = projectOutput(state, id, value);
  const held =
    published === undefined
      ? readHeldPlace(state, id)
      : readShownOutput(published);
  if (held === output || !isSame(held, output)) return;
  if (output === value) state.solved[id] = held;
  else if (Array.isArray(value) && Array.isArray(held))
    keepTrimmedArray(value, held);
}
