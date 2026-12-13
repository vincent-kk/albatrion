import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  EffectiveSchema,
  EffectiveSchemaOptions,
} from '../../../types/effectiveSchema';
import type { BlueprintNode, PropertyDeclaration } from '../../../types/node';
import type { SchemaTypeName } from '../../../types/schema';
import { REFERENCE_SETTING_PRIORITY } from '../../../../utils/selection/referenceSettingPriority';
import { orderReferenceSettings } from '../../../../utils/selection/orderReferenceSettings';
import type { EffectiveSchemaState } from '../../types/state';
import { applySchemaContribution } from '../apply/applySchemaContribution';
import { finalizeEffectiveSchema } from '../finalize/finalizeEffectiveSchema';
import { freezeEffectiveSchema } from '../finalize/freezeEffectiveSchema';
import { applyReferenceSettingHints } from './applyReferenceSettingHints';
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
      staticTypes && node.isNullable && staticTypes.indexOf(SCHEMA_TYPE_NULL) === -1
        ? [...staticTypes, SCHEMA_TYPE_NULL]
        : staticTypes,
  };
  for (let index = 0; index < declarations.length; index++) {
    const declaration = declarations[index];
    if (declaration.schema === false)
      return freezeEffectiveSchema({ schema: false, hasTypeConflict: false });
    if (declaration.schema === true) continue;
    applySchemaContribution(state, declaration, options, hasStaticTypeAnchor);
  }
  if (declarations.length > 1) {
    const ordered = orderReferenceSettings(declarations, declaration => declaration[REFERENCE_SETTING_PRIORITY]);
    if (ordered !== declarations) applyReferenceSettingHints(state.schema, declarations, ordered);
  }
  return finalizeEffectiveSchema(state, node, !hasStaticTypeAnchor);
};
