import { filter as filterArray } from '@winglet/common-utils/array';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { AnalysisContext } from '../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../structures/blueprint';
import { createKindReader } from './resolveNodeTypes/createKindReader';
import { resolveStaticTypes } from './resolveNodeTypes/resolveStaticTypes';
import { groupVariantTypes } from './resolveNodeTypes/groupVariantTypes';

/**
 * Resolve the static restriction and dynamic-only kind groups for one property.
 * @param context - Root-local references and diagnostic collector
 * @param declarations - Contributions ordered independently of JSON key order
 * @returns One static group, or same-fold groups for dynamically declared variants
 */
export const resolveNodeTypes = (
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
): {
  allowed: readonly SchemaTypeName[];
  declarations: readonly PropertyDeclaration[];
}[] => {
  const fixed = context.capabilities.isBranchless
    ? declarations
    : filterArray(
        declarations,
        (declaration) =>
          declaration.context === DECLARATION_CONTEXT_CONJUNCTION && !declaration.gates.length,
      );
  const evidence = createKindReader(context, declarations);
  return fixed.some(({ role }) => role === DECLARATION_ROLE_DECLARATION)
    ? [
        {
          allowed: resolveStaticTypes(context, fixed, declarations, evidence),
          declarations,
        },
      ]
    : groupVariantTypes(context, declarations, evidence);
};
