import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { CONDITION_EXPRESSION_KEY } from '../../../constants/gateCondition';
import { inheritsSelectedGate } from './inheritsSelectedGate';
import { FLAG_NAMES, readFlagExpression } from './readFlagExpression';

/**
 * Tell whether an address needs selected facts for fragment or alternative candidates.
 * @param unit - The field's compilation graph.
 * @param parent - Its parent occurrence, or -1 for a graph root.
 * @param candidates - The address's structural candidates.
 * @returns True when the address needs more than fixed direct activation.
 */
export function needsSelection(
  unit: CompileUnit,
  parent: number,
  candidates: readonly EdgeInput[],
): boolean {
  if (candidates.length !== 1) return true;
  const { contributions, holder } = candidates[0];
  if (holder !== undefined)
    return (
      contributions.some(({ gates, inFragment }) => gates.length > 0 || inFragment) ||
      FLAG_NAMES.some((name) => readFlagExpression(contributions, name) === null)
    );
  if (contributions.length !== 1) return true;
  const [contribution] = contributions;
  if (
    contribution.inFragment ||
    contribution.admissionOnly ||
    contribution.role !== DECLARATION_ROLE_DECLARATION ||
    contribution.declarationContext !== DECLARATION_CONTEXT_CONJUNCTION
  )
    return true;
  // From here on only a condition the declaration states or inherits can ask for a selection.
  if (contribution.gates.length === 0) return false;
  return (
    contribution.gates.some(
      ({ condition }) => !(CONDITION_EXPRESSION_KEY in condition),
    ) || inheritsSelectedGate(unit, parent, contribution)
  );
}
