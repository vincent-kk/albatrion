import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode } from '@/schema-form/errors';
import {
  EMPTY_INTERSECTION,
  intersectEnum,
} from '@/schema-form/helpers/schemaIntersection';
import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type {
  EffectiveSchemaOptions,
} from '../../../../../structures/blueprint';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import type { EffectiveSchemaFields } from '../../types/state';

/**
 * Intersect one authored enum with the accumulated values while preserving their order.
 * @param target - Fresh effective schema to receive the intersection.
 * @param source - The authored enum value; other values add no constraint.
 * @param schemaPath - Authored location of this contribution.
 * @param options - Static checks report an empty intersection.
 */
export const applyEnum = (
  target: EffectiveSchemaFields,
  source: unknown,
  schemaPath: string,
  options: EffectiveSchemaOptions,
): void => {
  const intersection = intersectEnum(
    isArray(target.enum) ? target.enum : undefined,
    isArray(source) ? source : undefined,
    true,
  );
  if (intersection === EMPTY_INTERSECTION) {
    if (options.mode === EFFECTIVE_SCHEMA_MODE_STATIC)
      throwBlueprintError(
        FormErrorCode.EmptyEnumIntersection,
        schemaPath,
        {},
        options,
      );
    target.enum = [];
    ownedSchemaValues.add(target.enum);
  } else if (intersection !== undefined) {
    if (intersection !== target.enum && intersection !== source)
      ownedSchemaValues.add(intersection);
    target.enum = intersection;
  }
};
