import type {
  BlueprintGate,
  FragmentWay,
} from '../../../../../../structures/blueprint';
import type { SlotWay } from '../../../types/slot';

/**
 * Read a way as the blueprint publishes it.
 * @param way - The way.
 * @param expand - Puts the conditions of a declaration where what it holds names it.
 * @returns Nothing for the root of the form, which no way brings.
 */
export function readWay(
  { holder, from, isTarget, standing, gates }: SlotWay,
  expand: (gates: readonly BlueprintGate[]) => readonly BlueprintGate[],
): readonly FragmentWay[] {
  if (!holder) return [];
  const [keyword, index] = standing.rank.slice(-2);
  return [
    {
      holderId: holder.id,
      ...(isTarget ? { isTarget } : { place: [keyword, index] }),
      // The conditions of the holder come first, as one that stands for all of them.
      gates: from ? gates.slice(1) : expand(gates),
      ...(!from && { standing }),
    },
  ];
}
