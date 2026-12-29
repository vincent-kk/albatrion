import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';

import { FormErrorCode } from '../../../../../../../errors';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaOptions } from '../../types/options';
import { intersectAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { readAllowedTypes } from '../../../utils/allowedTypes/readAllowedTypes';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import type { EffectiveSchemaState } from '../../types/state';

/**
 * Intersect accepted types and record the contributor that empties a solved type list.
 * @param state - Private accumulation state carrying the current restriction.
 * @param declaration - Current authored declaration and its inferred types.
 * @param options - Static/runtime error policy and collector.
 * @param hasStaticTypeAnchor - Whether analysis already supplied the starting restriction.
 * @returns Nothing; runtime emptiness is recorded for later hint serialization.
 */
export const applyTypeContribution = (
  state: EffectiveSchemaState,
  declaration: PropertyDeclaration,
  options: EffectiveSchemaOptions,
  hasStaticTypeAnchor: boolean,
): void => {
  const { schema, schemaPath, ownTypes, within = [undefined] } = declaration;
  // Inside an open alternative a type narrows that one, which the calculation resolves.
  if (typeof schema === 'boolean' || !within.includes(undefined)) return;
  if (
    !hasStaticTypeAnchor &&
    state.allowedTypes !== undefined &&
    schema.type === undefined
  )
    return;
  const types = hasStaticTypeAnchor
    ? readAllowedTypes(schema, schemaPath, options)
    : ownTypes;
  state.allowedTypes = intersectAllowedTypes(state.allowedTypes, types);
  if (state.allowedTypes?.length !== 0) return;
  if (hasStaticTypeAnchor && options.mode === EFFECTIVE_SCHEMA_MODE_STATIC)
    throwBlueprintError(
      FormErrorCode.AllOfTypeRedefinition,
      schemaPath,
      {
        guidance: 'Static type declarations must have a nonempty intersection.',
      },
      options,
    );
  state.hasConflictingType = true;
  if (!hasStaticTypeAnchor) state.typeConflictDeclaration ??= declaration.id;
};
