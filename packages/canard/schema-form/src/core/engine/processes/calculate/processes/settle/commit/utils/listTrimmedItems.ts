import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * List the items whose output appears or disappears because an array trims another number of empty positions at its end.
 * Such an item did not change itself, but it publishes its place in the array's output.
 * @param state - The mounted state at commit; the array's new output is solved and not yet published.
 * @param id - A container whose output changed.
 * @param notify - The occurrences to publish; gains the items.
 */
export function listTrimmedItems(
  state: State,
  id: number,
  notify: number[],
): void {
  const trim = state.template[id].trimmedOutputs?.get(state.local[id]);
  if (!trim || state.kind[id] !== ARRAY) return;
  const [before, after] = [state.published[id], state.solved[id]].map(
    (value) => {
      const output = trim(value);
      return Array.isArray(output) ? output.length : 0;
    },
  );
  const items = state.items[id]!;
  const end = Math.min(Math.max(before, after), items.length);
  for (let index = Math.min(before, after); index < end; index++)
    notify.push(items[index]);
}
