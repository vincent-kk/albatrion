import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import type {
  EffectiveSchema,
  EffectiveSchemaOptions,
} from '../../../types/effectiveSchema';
import type { BlueprintNode, PropertyDeclaration } from '../../../types/node';
import type { SchemaTypeName } from '../../../types/schema';
import type { EffectiveSchemaState } from '../../types/state';
import { applySchemaContribution } from '../apply/applySchemaContribution';
import { applySolvedSchemaContribution } from '../apply/applySolvedSchemaContribution';
import { finalizeEffectiveSchema } from '../finalize/finalizeEffectiveSchema';
import { freezeEffectiveSchema } from '../finalize/freezeEffectiveSchema';
import { mergeSingleStaticContribution } from './mergeSingleStaticContribution';

/**
 * Fold a selected authored sequence into a fresh renderer-hint object.
 * @param node - Stable static type and nullable metadata.
 * @param declarations - Applicable contributions already in total order.
 * @param options - Error collection and atomic group-merge policy.
 * @param hasStaticTypeAnchor - Whether the node's analyzed types are the field's starting restriction.
 * @returns Owned result envelope, frozen in development; a contributing false schema forbids values.
 */
export const mergeSchemaContributions = (
  node: BlueprintNode,
  declarations: readonly PropertyDeclaration[],
  options: EffectiveSchemaOptions,
  hasStaticTypeAnchor = true,
): EffectiveSchema => {
  const single = mergeSingleStaticContribution(node, declarations, options);
  if (single !== undefined) return single;
  const staticTypes: Optional<readonly SchemaTypeName[]> =
    !hasStaticTypeAnchor || node.schemaType === undefined
      ? undefined
      : isArray(node.schemaType)
        ? node.schemaType
        : [node.schemaType];
  const state: EffectiveSchemaState = {
    schema: {},
    patterns: [],
    hasConflictingConst: false,
    hasConflictingType: false,
    allowedTypes:
      staticTypes && node.isNullable && staticTypes.indexOf('null') === -1
        ? [...staticTypes, 'null']
        : staticTypes,
  };
  const applyContribution = hasStaticTypeAnchor
    ? applySchemaContribution
    : applySolvedSchemaContribution;
  for (let index = 0; index < declarations.length; index++) {
    const declaration = declarations[index];
    if (declaration.schema === false)
      return freezeEffectiveSchema({ schema: false, hasTypeConflict: false });
    if (declaration.schema === true) continue;
    applyContribution(state, declaration, options);
  }
  return finalizeEffectiveSchema(state, node, !hasStaticTypeAnchor);
};
