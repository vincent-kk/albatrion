import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { setLeaf } from '../../../../utils/cells/setLeaf';
import { readShownFact } from '../../../../utils/equations/selection/readShownFact';
import { journalWrite } from '../../../../utils/journal/journalWrite';
import { enqueue } from '../../../../utils/queue/enqueue';

/**
 * Read a leaf again under the kinds of its new selection and let the next wave compare a changed formula.
 * @param state - The state in the layout step.
 * @param next - The live leaf.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 */
export function updateSelectedLeaf(
  state: State,
  next: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  if (after.accept !== before.accept || after.derived !== before.derived)
    setLeaf(
      state,
      next,
      state.readAccepted[next](state, next, state.stored[state.slot[next]]),
    );
  if (after.derived?.expression !== before.derived?.expression)
    return enqueue(state, next);
  if (!after.derived || after.watch === before.watch) return;

  const slot = state.slot[next];
  const last = state.key[slot];
  if (last) {
    // readConsumed appends watch values after the formula and its arguments.
    // Keep the old facts for retained paths so a concurrent value change still counts.
    const offset = 1 + after.derived.reads.length;
    const aligned = last.slice(0, offset);
    const previous = new Map<number, number>();
    before.watch?.forEach((read, index) => previous.set(read, offset + index));
    for (const read of after.watch ?? []) {
      const index = previous.get(read);
      aligned.push(
        index === undefined ? readShownFact(state, state.instanceMap[next][read]) : last[index],
      );
    }
    journalWrite(state, 'key', slot);
    state.key[slot] = aligned;
  }
  enqueue(state, next);
}
