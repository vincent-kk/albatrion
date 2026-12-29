import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import { createGateSets } from './createGateSets';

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
  const suppliers = createGateSets();
  for (const contribution of contributions)
    if (suppliesKinds(contribution)) suppliers.add(contribution.gates);
  return !open.every(({ gates }) => suppliers.hasWithin(gates));
}

/** Tell whether a contribution gives its kinds to the field whenever it applies. */
const suppliesKinds = (contribution: ContributionInput): boolean =>
  contribution.kinds !== undefined &&
  !contribution.within &&
  contribution.declarationContext === DECLARATION_CONTEXT_CONJUNCTION &&
  !contribution.admissionOnly;
