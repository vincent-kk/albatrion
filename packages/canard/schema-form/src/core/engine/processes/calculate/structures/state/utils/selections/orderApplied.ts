import { KEY_JOIN_SEPARATOR } from '@/schema-form/core/engine/foundations/constants/cacheKey';
import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  AppliedContributions,
  GateCoordinate,
  SelectionPlan,
  SlotWalk,
} from '../../../graph/types/selection';
import type { StandingReader } from './placeStanding';
import { readSurroundings } from './readSurroundings';
import { walkSlot } from './walkSlot';

/** Joins the parts of a key. */
const PART_SEPARATOR = ' ';

/**
 * Put the contributions that apply at an address in the order they are written at the place, and in the one in which their
 * settings replace each other.
 * @param plan - The contributions of the address.
 * @param walk - The ways to them.
 * @param applied - The positions of those that apply, increasing.
 * @param holds - Tells whether a condition holds.
 * @param read - Reads where a declaration around stands at the place.
 */
export function orderApplied(
  { contributions }: Pick<SelectionPlan, 'contributions'>,
  walk: SlotWalk,
  applied: readonly number[],
  holds: (guard: GateCoordinate) => boolean,
  read: StandingReader,
): AppliedContributions {
  const { standings, settings } = walkSlot(
    walk,
    applied,
    holds,
    readSurroundings(walk.order, read),
  );
  const authored = [...standings.keys()];
  // Only the shapes of an address are counted, and only an alternative asks.
  const hasSeveralShapes = authored.some((node) => {
    const { role, admissionOnly } = contributions[node].input;
    return (
      role === DECLARATION_ROLE_DECLARATION &&
      !admissionOnly &&
      standings.get(node)!.isSeveral
    );
  });
  return {
    key: [authored, settings, [hasSeveralShapes ? 1 : 0]]
      .map((nodes) => nodes.join(KEY_JOIN_SEPARATOR))
      .join(PART_SEPARATOR),
    contributions: authored.map((index) => contributions[index]),
    settings: settings.map((index) => contributions[index].input),
    ...(hasSeveralShapes && { hasSeveralShapes }),
  };
}
