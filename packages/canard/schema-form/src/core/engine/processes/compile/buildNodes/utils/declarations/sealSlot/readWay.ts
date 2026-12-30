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
  const [keyword, index] = standing.rank.slice(-2);
  return {
    holderId: holder.id,
    ...(isTarget ? { isTarget } : { place: [keyword, index] }),
    // The conditions of the holder come first, as one that stands for all of them.
    gates: from ? gates.slice(1) : gates,
    ...(!from && { standing }),
  };
}
