import type { State } from '../../../../../structures/state/types/state';
import { relive } from './relive';
import { applySelection } from './selection/applySelection';
import { settleFlips } from './settleFlips';
import type { DecidedLayout } from './storeSelections';
import { waitsForList } from './waitsForList';

/**
 * Let the stored conditions and selections take effect at once, the second half of a layout step: every reached field
 * follows its parent and its conditions, an outer one first. A child of a container appears only where the conditions
 * could read the container, so the others wait for the next step.
 * @param state - The state after `storeSelections`; journals liveness, lists the fields that appear and forgets the
 *   decisions before the step.
 * @param layout - What `storeSelections` returned.
 * @throws BudgetError when more fields are live, or lie deeper, than a form may have.
 */
export function applyLayout(
  state: State,
  { shown, changes }: DecidedLayout,
): void {
  const { layoutQueue, former, turnedNulls } = state.work;
  former.clear();
  const levels: number[][] = [];
  for (const id of layoutQueue) (levels[state.depth[id]] ??= []).push(id);
  layoutQueue.clear();
  const flips: number[] = [];
  for (const level of levels)
    for (const id of level ?? [])
      if (!waitsForList(state, id)) relive(state, id, flips, shown.get(id));
  settleFlips(state, flips);
  turnedNulls.clear();
  for (const [id, before, after] of changes)
    applySelection(state, id, before, after);
}
