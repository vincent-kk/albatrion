import { keepMemo } from '../../../../../../foundations/utils/cache/keepMemo';
import { readMemo } from '../../../../../../foundations/utils/cache/readMemo';
import type {
  GateCoordinate,
  SelectedFacts,
  SelectionPlan,
  SlotWalk,
} from '../../../graph/types/selection';
import { getWalkReader } from './getWalkReader';
import { orderApplied } from './orderApplied';
import type { StandingReader } from './placeStanding';

/**
 * Select the facts of an address whose order follows from its open ways. A row that is there and one that is not have the same
 * facts where the walk has the same name, so each walk is selected from once.
 * @param plan - The contributions of the address, and the facts that were used lately.
 * @param walk - The ways to them.
 * @param holds - Tells whether a condition holds.
 * @param read - Reads where a declaration around stands at the place.
 */
export function selectWalked(
  plan: SelectionPlan,
  walk: SlotWalk,
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
): SelectedFacts {
  const { contributions } = plan;
  const reader = getWalkReader({ walk, contributions });
  const asked = reader.ask(holds, read);
  const held = readMemo(plan.keys, asked.name);
  if (held) return held;
  const facts = plan.resolve(
    orderApplied(plan, reader.walk(asked, read)),
  );
  keepMemo(plan.keys, asked.name, facts);
  return facts;
}
