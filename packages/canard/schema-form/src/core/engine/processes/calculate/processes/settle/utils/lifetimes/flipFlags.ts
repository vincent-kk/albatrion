import type { InstanceMap } from '../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../structures/state/types/state';
import { setFlagAttachment } from '../selections/setFlagAttachment';

/**
 * Let the presentation rules of a field with fixed declarations run once it shows, and forget what they read and decided once
 * it is hidden. `reliveSelectedFlags` does it where a selection chooses the declarations.
 * @param state - The state; queues the rules, or journals what they give up.
 * @param map - The instance of the field.
 * @param flags - Its rules, by coordinate (`Graph.fixedFlags`).
 * @param on - Whether the field shows now.
 */
export function flipFlags(
  state: State,
  map: InstanceMap,
  flags: readonly number[],
  on: boolean,
): void {
  for (const flag of flags)
    if (on) state.work.flagQueue.add(map[flag]);
    else setFlagAttachment(state, map[flag], false);
}
