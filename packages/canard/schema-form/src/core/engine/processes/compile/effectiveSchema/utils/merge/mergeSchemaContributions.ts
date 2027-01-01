import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  BlueprintNode,
  EffectiveSchema,
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../structures/blueprint';
import type { EffectiveSchemaOptions, MergedResults } from '../../types/options';
import { REFERENCE_SETTING_PRIORITY } from '../../../../../foundations/utils/selection/referenceSettingPriority';
import { orderReferenceSettings } from '../../../../../foundations/utils/selection/orderReferenceSettings';
import type { EffectiveSchemaState } from '../../types/state';
import { applySchemaContribution } from '../apply/applySchemaContribution';
import { finalizeEffectiveSchema } from '../finalize/finalizeEffectiveSchema';
import { freezeEffectiveSchema } from '../finalize/freezeEffectiveSchema';
import { applyLastWritten } from './applyLastWritten';
import { applyReferenceSettingHints } from './applyReferenceSettingHints';
import { dropOutrankedDefault } from './dropOutrankedDefault';
import { mergePresentation } from './mergePresentation';
import { mergeSingleStaticContribution } from './mergeSingleStaticContribution';
import { moveJoinedPieces } from './moveJoinedPieces';

/**
 * Fold a selected authored sequence into a fresh renderer-hint object.
 * @param node - Stable static type and nullable metadata.
 * @param declarations - Applicable contributions already in total order.
 * @param options - Error collection and atomic group-merge policy.
 * @param hasStaticTypeAnchor - Whether the node's analyzed types are the field's starting restriction.
 * @param presentations - The latest groups of `presentation` for this node and policy, which the result can share.
 * @param settings - The declarations in the order in which their settings replace each other. Without it the references beside
 *   which they stand tell it.
 * @param written - The same declarations as they are written, each at its last open way.
 * @returns Owned result envelope, frozen in development; a contributing false schema forbids values.
 */
export const mergeSchemaContributions = (
  node: BlueprintNode,
  declarations: readonly PropertyDeclaration[],
  options: EffectiveSchemaOptions,
  hasStaticTypeAnchor = true,
  presentations?: MergedResults['presentations'],
  settings?: readonly PropertyDeclaration[],
  written?: readonly PropertyDeclaration[],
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
  const ends: number[] = [];
  for (let index = 0; index < declarations.length; index++) {
    const declaration = declarations[index];
    if (declaration.schema === false)
      return freezeEffectiveSchema({ schema: false, hasTypeConflict: false });
    if (declaration.schema !== true)
      applySchemaContribution(state, declaration, options, hasStaticTypeAnchor);
    if (written) ends.push(state.schema.allOf?.length ?? 0);
  }
  if (declarations.length > 1) {
    const ordered =
      settings ??
      orderReferenceSettings(
        declarations,
        (declaration) => declaration[REFERENCE_SETTING_PRIORITY],
      );
    if (state.hasMultiplePresentations)
      state.schema.presentation = mergePresentation(ordered, presentations);
    if (written) {
      applyLastWritten(state.schema, declarations, written);
      moveJoinedPieces(state.schema, declarations, written, ends);
    }
    if (ordered !== declarations) applyReferenceSettingHints(state.schema, declarations, ordered);
    dropOutrankedDefault(state.schema, ordered);
  }
  return finalizeEffectiveSchema(state, node, !hasStaticTypeAnchor);
};
