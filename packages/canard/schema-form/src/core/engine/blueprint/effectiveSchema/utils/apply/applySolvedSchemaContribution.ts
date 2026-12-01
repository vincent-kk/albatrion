import { SCHEMA_GROUP } from '../../../../constants/schemaGroup';
import type { EffectiveSchemaOptions } from '../../../types/effectiveSchema';
import type { PropertyDeclaration } from '../../../types/node';
import { intersectAllowedTypes } from '../../../utils/allowedTypes/intersectAllowedTypes';
import type { EffectiveSchemaState } from '../../types/state';
import { mergeHintGroup } from '../merge/mergeHintGroup';
import { applyControlHints } from './applyControlHints';
import { applyEnum } from './applyEnum';

/**
 * Fold one selected declaration into the published schema by authored key presence.
 * @param state - Fresh result state; only the schema and type accumulator are mutated.
 * @param declaration - Facet supplier already selected by the field's solution.
 * @param options - Error and renderer atomicity policies.
 */
export const applySolvedSchemaContribution = (
  state: EffectiveSchemaState,
  declaration: PropertyDeclaration,
  options: EffectiveSchemaOptions,
): void => {
  const { schema, schemaPath } = declaration;
  if (typeof schema === 'boolean') return;
  if (state.allowedTypes === undefined || schema.type !== undefined) {
    state.allowedTypes = intersectAllowedTypes(
      state.allowedTypes,
      declaration.ownTypes,
    );
    if (state.allowedTypes?.length === 0) {
      state.hasConflictingType = true;
      state.typeConflictDeclaration ??= declaration.id;
    }
  }
  for (const key of Object.keys(schema)) {
    const value = schema[key];
    if (key === 'type' || key === 'nullable') continue;
    if (key === 'enum') applyEnum(state.schema, value, schemaPath, options);
    else if (key === SCHEMA_GROUP.controls) {
      if (declaration.scope === 'node')
        applyControlHints(state.schema, value, true);
    } else if (key === SCHEMA_GROUP.options)
      state.schema.options = mergeHintGroup(
        state.schema.options,
        value,
        true,
        options.isAtomic,
        true,
      );
    else if (value === undefined) delete state.schema[key];
    else state.schema[key] = value;
  }
};
