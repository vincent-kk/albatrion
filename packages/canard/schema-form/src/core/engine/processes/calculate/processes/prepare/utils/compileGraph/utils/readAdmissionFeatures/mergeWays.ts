import type {
  BoundDeclaration,
  ContributionInput,
  EdgeInput,
} from '../../../../../../structures/contract/types/graphInput';
import { createAnswerGate } from '../bindTemplateRoot/utils/createAnswerGate';
import { isOutside } from '../bindTemplateRoot/utils/isOutside';
import { describeSupply } from './describeSupply';

/** Stands for the conditions around a declaration. The scan asks whether there is one and never which. */
const AROUND = createAnswerGate(0, { conditionLists: [] });

/**
 * Keep one of the ways that bring a declaration to a binding, since the scan asks nothing about ways. Every way would bring all
 * that stands below once more, and the ways multiply with each level.
 * @param edge - The binding.
 * @returns The binding without repeated declarations; the same edge when it has none.
 */
export function mergeWays(edge: EdgeInput): EdgeInput {
  const { contributions } = edge;
  const kept = new Map<ContributionInput, BoundDeclaration>();
  const supplies = new Set<string>();
  for (const contribution of contributions) {
    const supply = describeSupply(contribution);
    if (supplies.has(supply)) continue;
    supplies.add(supply);
    kept.set(contribution, {
      layoutPlace: contribution,
      ...(contribution.gates.some(isOutside) && { around: AROUND }),
    });
  }
  return kept.size === contributions.length ? edge : edge.rebind(kept);
}
