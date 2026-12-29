import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import { createNameSets } from '../../createNameSets';
import { isOnlyWithin } from '../../solveSelectedKinds/isOnlyWithin';

/**
 * Tell whether the static kinds of an edge can win: a declaration can apply while no conjunction that states kinds does. One
 * applies with the declaration for certain when all its conditions are among those of the declaration.
 * @param contributions - What the edge carries.
 */
export function needsStaticKinds(
  contributions: readonly ContributionInput[],
): boolean {
  const open = contributions.filter(
    (contribution) =>
      contribution.role === DECLARATION_ROLE_DECLARATION &&
      !suppliesKinds(contribution),
  );
  if (!open.length) return false;
  const suppliers = contributions.filter(suppliesKinds).map(nameGates);
  const sets = createNameSets(suppliers);
  suppliers.forEach(sets.add);
  return !open.every((contribution) => sets.hasWithin(nameGates(contribution)));
}

/** Tell whether a contribution gives its kinds to the field whenever it applies. */
const suppliesKinds = (contribution: ContributionInput): boolean =>
  contribution.kinds !== undefined &&
  !isOnlyWithin(contribution) &&
  contribution.declarationContext === DECLARATION_CONTEXT_CONJUNCTION &&
  !contribution.admissionOnly;

/** Name the conditions of a contribution. Two are one when they are stated at one address and hold on the same side. */
const nameGates = ({ gates }: ContributionInput): readonly string[] =>
  gates.map(({ schemaPath, negated }) => (negated ? '!' : '@') + schemaPath);
