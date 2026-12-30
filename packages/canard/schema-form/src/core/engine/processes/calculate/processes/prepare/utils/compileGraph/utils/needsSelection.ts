import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../structures/contract/types/graphInput';
import { isAlternative } from '../../../../../structures/contract/utils/declarations/isAlternative';
import type { CompileUnit } from '../../../types/compileUnit';
import { CONDITION_ANSWER_KEY, CONDITION_EXPRESSION_KEY } from '../../../constants/gateCondition';
import { inheritsSelectedGate } from './inheritsSelectedGate';
import { isImpliedAnswer } from './isImpliedAnswer';
import { isOrderedByWays } from './standings/isOrderedByWays';
import { FLAG_NAMES, readFlagExpression } from './readFlagExpression';

/**
 * Tell whether an address needs selected facts: for fragment or alternative candidates, or for the order its place tells.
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
  if (holder !== undefined) {
    let flags = 0;
    for (const contribution of contributions) {
      if (contribution.inFragment || !contribution.gates.every(isImpliedAnswer))
        return true;
      if (contribution.flags) flags++;
    }
    // An alternative nothing chooses narrows the types of what stands beside it, which only a selection reads.
    const isNarrowed =
      contributions.some(isAlternative) &&
      contributions.filter(declaresField).length > 1;
    return (
      isNarrowed ||
      (flags > 1 && FLAG_NAMES.some((name) => readFlagExpression(contributions, name) === null)) ||
      isOrderedByWays(
        unit,
        parent,
        contributions.map((input) => ({ edge: candidates[0], input })),
      )
    );
  }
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
      ({ condition }) => !(CONDITION_EXPRESSION_KEY in condition || CONDITION_ANSWER_KEY in condition),
    ) || inheritsSelectedGate(unit, parent, contribution)
  );
}

/** Tell a declaration of the field from what one refers to and from the values of a tag. */
const declaresField = ({ role, admissionOnly }: ContributionInput): boolean =>
  role === DECLARATION_ROLE_DECLARATION && !admissionOnly;
