import type { FragmentWay } from '../../../../../../structures/blueprint';
import type { SlotWay } from '../../../types/slot';

/**
 * Read a way as the blueprint publishes it.
 * @param way - The way.
 * @param holder - What holds the declaration by this way.
 */
export function readWay(
  { from, isTarget, standing, gates }: SlotWay,
  holder: NonNullable<SlotWay['holder']>,
): FragmentWay {
  const holderId = holder.id;
  // The conditions of the holder come first, as one that stands for all of them.
  const own = from ? gates.slice(1) : gates;
  if (isTarget)
    return from
      ? { holderId, isTarget, gates: own }
      : { holderId, isTarget, gates: own, standing };
  const { rank } = standing;
  const place = [rank[rank.length - 2], rank[rank.length - 1]] as const;
  return from
    ? { holderId, place, gates: own }
    : { holderId, place, gates: own, standing };
}
