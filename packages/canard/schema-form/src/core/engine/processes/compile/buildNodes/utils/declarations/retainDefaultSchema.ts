import { isArray } from '@winglet/common-utils/filter';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { getHostDerived } from '../../../../../foundations/utils/cache/derivedRecords';
import type { AnalysisContext, MutableNode } from '../../../types/analysis';
import type { EffectiveSchema } from '../../../../../structures/blueprint';

/**
 * Keep the effective schema built for strategy checks as the node's default, when one plain declaration makes both equal.
 * @param context - Construction state with the diagnostic policies, which a kept schema must not depend on
 * @param node - Registered template
 * @param effective - Its static effective schema
 */
export const retainDefaultSchema = (
  context: AnalysisContext,
  node: MutableNode,
  effective: EffectiveSchema,
): void => {
  if (
    node.declarations.length === 1 &&
    node.declarations[0].gates.length === 0 &&
    !node.isNullable &&
    context.options.isAtomic === undefined &&
    context.options.collect === undefined
  ) {
    const declaration = node.declarations[0];
    const schema = declaration.schema;
    if (
      declaration.context === DECLARATION_CONTEXT_CONJUNCTION &&
      declaration.role === DECLARATION_ROLE_DECLARATION &&
      declaration.scope === DECLARATION_SCOPE_NODE &&
      !declaration.isValidationOnly &&
      (typeof schema === 'boolean' ||
        (schema.nullable === undefined &&
          schema.pattern === undefined &&
          !isArray(schema.type)))
    )
      getHostDerived<'defaultEffectiveSchema', EffectiveSchema>(
        node,
      ).defaultEffectiveSchema = effective;
  }
};
