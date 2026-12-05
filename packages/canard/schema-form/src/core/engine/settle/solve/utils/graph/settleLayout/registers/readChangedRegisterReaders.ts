import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import { readComponentTopology } from './readComponentTopology';
import type { ComponentRelation } from './readComponentTopology';

/**
 * Locate previous readers whose component topology cannot supply a new layout.
 * @param previous - Component coordinates that supplied the selected cells
 * @param current - Newly bound relation and its incoming reader edges
 * @param retain - Receives a current member whose complete predecessor is still aligned
 * @returns Earlier ordinals invalidated before the new prefix can expose them
 */
export function* readChangedRegisterReaders(
  previous: ComponentRelation,
  current: ComponentRelation,
  retain?: (ordinal: number) => void,
): IterableIterator<number> {
  const live = new Map(current.components.map((component) =>
    [current.readerIds[component[0]], component],
  ));
  for (const component of previous.components) {
    const next = live.get(previous.readerIds[component[0]]);
    if (next && component.every((ordinal, member) => previous.readerRows[ordinal] === current.readerRows[next[member]]) && sameModelValue(
      readComponentTopology(previous, component), readComponentTopology(current, next), true,
    )) {
      for (const ordinal of next) retain?.(ordinal);
      continue;
    }
    yield* component;
  }
}
