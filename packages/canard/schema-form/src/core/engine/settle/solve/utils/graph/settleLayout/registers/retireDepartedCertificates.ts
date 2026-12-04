import type { StoreOverlay } from '../../../../../utils/sources/StoreOverlay';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { HeldComponent } from './heldComponent';
import { readComponentTopology } from './readComponentTopology';
import type { ComponentRelation } from './readComponentTopology';

/**
 * Withdraw certificates when the installed component no longer supplies their binding evidence.
 * @param previous - Graph under which the currently offered evidence completed
 * @param current - Graph installed before visiting the current schedule
 * @param completed - Private journal of updates to the successful version
 */
export function retireDepartedCertificates(
  previous: ComponentRelation,
  current: ComponentRelation,
  completed: StoreOverlay<string, HeldComponent>,
): void {
  const live = new Map(current.components.map((component) =>
    [current.occurrences.rule(component[0]).key, component],
  ));
  for (const component of previous.components) {
    const [first] = component;
    const key = previous.occurrences.rule(first).key;
    if (!completed.has(key)) continue;
    const next = live.get(key);
    if (!next || !sameModelValue(
      readComponentTopology(previous, component),
      readComponentTopology(current, next),
      true,
    )) completed.set(key, undefined);
  }
}
