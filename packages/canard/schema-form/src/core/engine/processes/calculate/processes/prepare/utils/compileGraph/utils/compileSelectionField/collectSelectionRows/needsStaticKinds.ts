import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { createSupplyReader } from '../../createSupplyReader';
import { isOnlyWithin } from '../../solveSelectedKinds/isOnlyWithin';

/**
 * Tell whether the static kinds of an edge can win: a declaration can apply while no conjunction that states kinds does
 * (`createSupplyReader`).
 * @param contributions - What the edge carries.
 * @param answersBehind - The answers of the place from which others follow (`CompileUnit.answersBehind`).
 */
export function needsStaticKinds(
  contributions: readonly ContributionInput[],
  answersBehind?: CompileUnit['answersBehind'],
): boolean {
  const open = contributions.filter(
    (contribution) =>
      contribution.role === DECLARATION_ROLE_DECLARATION &&
      !suppliesKinds(contribution),
  );
  if (!open.length) return false;
  const isSupplied = createSupplyReader(
    contributions.filter(suppliesKinds).map(({ gates }) => gates),
    answersBehind,
  );
  return !open.every(({ gates }) => isSupplied(gates));
}

/** Tell whether a contribution gives its kinds to the field whenever it applies. */
const suppliesKinds = (contribution: ContributionInput): boolean =>
  contribution.kinds !== undefined &&
  !isOnlyWithin(contribution) &&
  contribution.declarationContext === DECLARATION_CONTEXT_CONJUNCTION &&
  !contribution.admissionOnly;
