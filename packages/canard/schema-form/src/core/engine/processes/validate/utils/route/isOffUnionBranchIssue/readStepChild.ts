import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import {
  SCHEMA_KEYWORD_ITEMS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../structures/blueprint';
import {
  SCHEMA_STEP_ARGUMENT_NAME,
  SCHEMA_STEP_ARGUMENT_NONE,
  STEP_CHILD_KIND_CHILD,
} from '../../../constants/schemaRouting';
import { isSchemaValue } from './isSchemaValue';
import type { SchemaStepRule } from './schemaSteps';

/** A decimal array index as a location segment. */
const INDEX = /^\d+$/;

/** The result of taking one table step from an authored object. */
export type StepChild =
  | {
      /** The step exists. */
      readonly kind: 'child';
      /** The subschema the step enters. */
      readonly schema: BlueprintSchema;
      /** The name or index consumed after the keyword, absent when none is. */
      readonly argument?: string;
    }
  /** The keyword, its value, the argument's shape or the named entry does not exist in the object. */
  | { readonly kind: 'missing' };

/**
 * Take one table step from an authored object through the authored document.
 * @param object - Object the step starts from; a boolean schema has no steps.
 * @param keyword - The step's keyword.
 * @param rule - The keyword's table entry.
 * @param next - The location segment after the keyword, consumed when the step takes an argument.
 * @returns The subschema and the consumed argument, or why the step does not exist.
 */
export const readStepChild = (
  object: BlueprintSchema,
  keyword: string,
  rule: SchemaStepRule,
  next: string | undefined,
): StepChild => {
  if (typeof object !== 'object' || !hasOwnProperty(object, keyword))
    return MISSING;
  const value: unknown = Reflect.get(object, keyword);
  if (
    rule.argument === SCHEMA_STEP_ARGUMENT_NONE ||
    (rule.argument === SCHEMA_KEYWORD_ITEMS && !isArray(value))
  )
    return toChild(value, undefined);
  if (next === undefined) return MISSING;
  if (rule.argument === SCHEMA_STEP_ARGUMENT_NAME) {
    if (value === null || typeof value !== 'object' || isArray(value))
      return MISSING;
    if (!hasOwnProperty(value, next)) return MISSING;
    return toChild(Reflect.get(value, next), next);
  }
  if (!isArray(value) || !INDEX.test(next)) return MISSING;
  return toChild(value[Number(next)], next);
};

/** Shared result for a step that does not exist. */
const MISSING: StepChild = { kind: 'missing' };

/**
 * Accept a value as a subschema.
 * @param value - Authored value the step reaches.
 * @param argument - Consumed argument.
 * @returns The child, or missing when the value is not a boolean or a non-array object.
 */
const toChild = (value: unknown, argument: string | undefined): StepChild =>
  isSchemaValue(value)
    ? { kind: STEP_CHILD_KIND_CHILD, schema: value, argument }
    : MISSING;
