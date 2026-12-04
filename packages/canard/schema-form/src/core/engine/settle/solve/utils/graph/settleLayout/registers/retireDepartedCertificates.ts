import type { StoreOverlay } from '../../../../../utils/sources/StoreOverlay';
import type { LayoutRelation } from '../relations/layoutRelation';
import type { HeldComponent } from './heldComponent';

/**
 * Withdraw component certificates whose representative left the canonical order.
 * @param previous - Graph under which the currently offered evidence completed
 * @param current - Graph installed before visiting the current schedule
 * @param completed - Private journal of updates to the successful version
 */
export function retireDepartedCertificates(
  previous: LayoutRelation,
  current: LayoutRelation,
  completed: StoreOverlay<string, HeldComponent>,
): void {
  const live = new Set(current.components.map(([first]) => current.equations[first].rule.key));
  for (const [first] of previous.components) {
    const key = previous.equations[first].rule.key;
    if (!live.has(key) && completed.has(key)) completed.set(key, undefined);
  }
}
