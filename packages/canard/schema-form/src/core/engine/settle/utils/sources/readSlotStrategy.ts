import type { BlueprintNode } from '../../../blueprint';
import type { NodeStrategy } from '../../../types/strategy';
import type { SolvedBaseline } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';
import { readFieldAtSlot } from './readFieldAtSlot';

/**
 * Resolve the strategy that owns an aligned slot in a view.
 * @param source - The aligned slot, when this address already has an owner
 * @param view - A solution or the solved strategy of the field live at this slot
 * @param layouts - The authored candidates that can admit this slot
 * @returns The live vote, else the owner's last live commit, else terminal by declaration, else undefined
 */
export function readSlotStrategy(
  source: FieldSource | undefined,
  view?: Pick<SolvedBaseline, 'fields' | 'instancesBySlot'> | NodeStrategy,
  layouts?: readonly BlueprintNode[],
): NodeStrategy | undefined {
  const live =
    typeof view === 'string'
      ? view
      : source && view && readFieldAtSlot(view, source)?.strategy;
  const strategy = live ?? source?.lastStrategy;
  if (strategy !== undefined) return strategy;
  if (!layouts?.length) return undefined;
  const hasGuaranteedVote = layouts.every(
    ({ strategyCapability }) =>
      strategyCapability.kind === 'terminal' &&
      (!strategyCapability.requiresSoleLayout || layouts.length === 1),
  );
  return hasGuaranteedVote ? 'terminal' : undefined;
}
