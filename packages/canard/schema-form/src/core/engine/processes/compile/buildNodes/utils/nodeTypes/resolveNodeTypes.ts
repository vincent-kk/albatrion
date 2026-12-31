import { filter as filterArray } from '@winglet/common-utils/array';


import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import { createKindReader, type KindReader } from './resolveNodeTypes/createKindReader';
import { layContainers } from './resolveNodeTypes/layContainers';
import { resolveStaticTypes } from './resolveNodeTypes/resolveStaticTypes';
import { groupVariantTypes, type VariantGroup } from './resolveNodeTypes/groupVariantTypes';

/**
 * Resolve the static restriction and dynamic-only kind groups for one property.
 * @param context - Root-local references and diagnostic collector
 * @param declarations - Contributions ordered independently of JSON key order
 * @returns One static group, or same-fold groups for dynamically declared variants
 */
export const resolveNodeTypes = (
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): VariantGroup[] => {
  const fixed = context.capabilities.isBranchless
    ? declarations
    : filterArray(
        declarations,
        (declaration) =>
          declaration.context === DECLARATION_CONTEXT_CONJUNCTION && !declaration.gates.length,
      );
  let evidence: KindReader | undefined;
  // Where the types are stated nothing is inferred, and most fields state theirs.
  const readEvidence = () => (evidence ??= createKindReader(context, declarations));
  // Types that contradict each other are reported before anything is laid out.
  const allowed = fixed.some(({ role }) => role === DECLARATION_ROLE_DECLARATION)
    ? resolveStaticTypes(context, fixed, declarations, readEvidence)
    : undefined;
  const groups = allowed
    ? [{ allowed, declarations }]
    : groupVariantTypes(context, declarations, readEvidence());
  return declarations.length > 1
    ? layContainers(context, declarations, groups)
    : groups;
};
