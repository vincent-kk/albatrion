import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { setFlagAttachment } from '../../../../utils/selections/setFlagAttachment';

/**
 * Attach or forget flag rules as a selection changes.
 * @param state - The mounted state and active journal.
 * @param instance - Coordinates of the form or item instance.
 * @param previous - Facts before the selector changed.
 * @param next - Facts after the selector changed.
 */
export function updateSelectedFlags(
  state: State,
  instance: number[],
  previous: SelectedFacts,
  next: SelectedFacts,
): void {
  for (const flag of previous.flagCells)
    if (!next.flagCells.includes(flag))
      setFlagAttachment(state, instance[flag], false);
  for (const flag of next.flagCells)
    if (!previous.flagCells.includes(flag))
      setFlagAttachment(state, instance[flag], true);
}
