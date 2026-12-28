import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';

/**
 * Tell whether one layout necessarily has all of its type constraints at once.
 * @param candidates - The edges of one address.
 * @returns Whether the intersection alone determines both storage and the selected node.
 */
export function isFixedConjunction(candidates: readonly EdgeInput[]): boolean {
  return (
    candidates.length === 1 &&
    candidates[0].contributions.every(
      ({ gates, admissionOnly, declarationContext }) =>
        !gates.length &&
        !admissionOnly &&
        declarationContext === DECLARATION_CONTEXT_CONJUNCTION,
    )
  );
}
