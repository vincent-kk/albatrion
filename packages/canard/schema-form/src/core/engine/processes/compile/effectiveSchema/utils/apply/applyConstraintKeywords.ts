import { isArray } from '@winglet/common-utils/filter';

import type { Dictionary, Optional } from '@aileron/declare';

import { FormErrorCode } from '@/schema-form/errors';
import {
  EMPTY_INTERSECTION,
  intersectConst,
  intersectMaximum,
  intersectMinimum,
  intersectMultipleOf,
  validateRange,
} from '@/schema-form/helpers/schemaIntersection';
import {
  EFFECTIVE_SCHEMA_MODE_STATIC,
} from '@/schema-form/core/engine/processes/compile/constants/effectiveSchemaMode';
import {
  SCHEMA_KEYWORD_MAX_ITEMS,
  SCHEMA_KEYWORD_MAX_PROPERTIES,
  SCHEMA_KEYWORD_MIN_ITEMS,
  SCHEMA_KEYWORD_MIN_PROPERTIES,
} from '@/schema-form/core/engine/processes/compile/effectiveSchema/constants/schemaKeywords';
import {
  SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM,
  SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM,
  SCHEMA_KEYWORD_MAX_LENGTH,
  SCHEMA_KEYWORD_MAXIMUM,
  SCHEMA_KEYWORD_MIN_LENGTH,
  SCHEMA_KEYWORD_MINIMUM,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { EffectiveSchemaOptions } from '../../types/options';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import type { EffectiveSchemaState } from '../../types/state';
import { applyEnum } from './applyEnum';

/** Bound keyword paired with its boolean exclusive counterpart. */
const BOUND_KEYWORD_PAIRS = [
  [SCHEMA_KEYWORD_MINIMUM, SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM],
  [SCHEMA_KEYWORD_MAXIMUM, SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM],
] as const;

/** Paired monotone bounds; each pair is checked independently, never across keywords. */
const RANGES = [
  [SCHEMA_KEYWORD_MINIMUM, SCHEMA_KEYWORD_MAXIMUM],
  [SCHEMA_KEYWORD_EXCLUSIVE_MINIMUM, SCHEMA_KEYWORD_EXCLUSIVE_MAXIMUM],
  [SCHEMA_KEYWORD_MIN_LENGTH, SCHEMA_KEYWORD_MAX_LENGTH],
  [SCHEMA_KEYWORD_MIN_ITEMS, SCHEMA_KEYWORD_MAX_ITEMS],
  [SCHEMA_KEYWORD_MIN_PROPERTIES, SCHEMA_KEYWORD_MAX_PROPERTIES],
] as const;

/**
 * Intersect supported keyword families and translate leaf empty markers by mode.
 * @param state - Fresh effective schema state, never an authored schema.
 * @param source - Current contribution's keyword values.
 * @param schemaPath - Current authored location for static failures.
 * @param options - Runtime leaves invalid constraints for the validator; static throws only
 * when this contribution crosses an earlier one on the same keyword.
 * @returns Nothing; updates keyword constraints and sticky const conflict state.
 */
export const applyConstraintKeywords = (
  state: EffectiveSchemaState,
  source: Readonly<Dictionary<unknown>>,
  schemaPath: string,
  options: EffectiveSchemaOptions,
): void => {
  const target = state.schema;
  for (const [bound, exclusive] of BOUND_KEYWORD_PAIRS) {
    if (typeof source[exclusive] !== 'boolean') continue;
    const clause = {
      [exclusive]: source[exclusive],
      ...(source[bound] === undefined ? {} : { [bound]: source[bound] }),
    };
    ownedSchemaValues.add(clause);
    target.allOf = [...(isArray(target.allOf) ? target.allOf : []), clause];
    ownedSchemaValues.add(target.allOf);
  }
  for (const [lower, upper] of RANGES) {
    if (source[lower] === undefined && source[upper] === undefined) continue;
    const crossing =
      (numberValue(source[lower]) !== undefined ||
        numberValue(source[upper]) !== undefined) &&
      (target[lower] !== undefined || target[upper] !== undefined);
    const minimum = intersectMinimum(
      numberValue(target[lower]),
      numberValue(source[lower]),
    );
    const maximum = intersectMaximum(
      numberValue(target[upper]),
      numberValue(source[upper]),
    );
    if (minimum !== undefined) target[lower] = minimum;
    if (maximum !== undefined) target[upper] = maximum;
    if (
      options.mode === EFFECTIVE_SCHEMA_MODE_STATIC &&
      crossing &&
      validateRange(minimum, maximum) === EMPTY_INTERSECTION
    )
      throwBlueprintError(
        FormErrorCode.InvalidRange,
        schemaPath,
        { lower, upper, minimum, maximum },
        options,
      );
  }
  const multipleOf = intersectMultipleOf(
    numberValue(target.multipleOf),
    numberValue(source.multipleOf),
  );
  if (multipleOf !== undefined) target.multipleOf = multipleOf;
  applyEnum(target, source.enum, schemaPath, options);
  const constant = intersectConst(target.const, source.const);
  if (constant === EMPTY_INTERSECTION) {
    if (options.mode === EFFECTIVE_SCHEMA_MODE_STATIC)
      throwBlueprintError(
        FormErrorCode.ConflictingConstValues,
        schemaPath,
        {},
        options,
      );
    state.hasConflictingConst = true;
  } else if (constant !== undefined && !state.hasConflictingConst)
    target.const = constant;
  if (state.hasConflictingConst) {
    delete target.const;
    target.enum = [];
    ownedSchemaValues.add(target.enum);
  }
};

/**
 * Select numeric bounds for arithmetic intersection.
 * @param value - An authored keyword value whose type has not been narrowed.
 * @returns The numeric value, or undefined for a nonnumeric keyword form.
 */
function numberValue(value: unknown): Optional<number> {
  return typeof value === 'number' ? value : undefined;
}
