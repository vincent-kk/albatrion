import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_CONTAINS,
  SCHEMA_KEYWORD_DEPENDENCIES,
  SCHEMA_KEYWORD_DEPENDENT_SCHEMAS,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_NOT,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
  SCHEMA_KEYWORD_PROPERTIES,
  SCHEMA_KEYWORD_THEN,
  SCHEMA_KEYWORD_UNEVALUATED_ITEMS,
  SCHEMA_KEYWORD_UNEVALUATED_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import {
  SCHEMA_STEP_ARGUMENT_INDEX,
  SCHEMA_STEP_ARGUMENT_NAME,
  SCHEMA_STEP_ARGUMENT_NONE,
} from '../../../constants/schemaRouting';

/**
 * Argument a step consumes after its keyword: a property-like name, a decimal index, none, or
 * for `items` an index only when the authored value is an array.
 */
export type SchemaStepArgument = 'name' | 'index' | 'none' | 'items';

/** How one schema keyword is walked from an object to a subschema. */
export interface SchemaStepRule {
  /** Argument consumed after the keyword. */
  readonly argument: SchemaStepArgument;
  /** Whether the subschema applies to one instance token below the object's instance. */
  readonly isMove: boolean;
  /** Whether the blueprint binds fragments for the subschema; false for an untracked applicator. */
  readonly isTracked: boolean;
  /** Whether the step enters a `oneOf`/`anyOf` branch. */
  readonly isUnion: boolean;
}

/**
 * The fixed table of steps a position path may take, with their effect on the instance. A
 * keyword missing from the table cannot be walked.
 */
export const SCHEMA_STEPS: ReadonlyMap<string, SchemaStepRule> = new Map<
  string,
  SchemaStepRule
>([
  [
    SCHEMA_KEYWORD_ALL_OF,
    {
      argument: SCHEMA_STEP_ARGUMENT_INDEX,
      isMove: false,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_ANY_OF,
    {
      argument: SCHEMA_STEP_ARGUMENT_INDEX,
      isMove: false,
      isTracked: true,
      isUnion: true,
    },
  ],
  [
    SCHEMA_KEYWORD_ONE_OF,
    {
      argument: SCHEMA_STEP_ARGUMENT_INDEX,
      isMove: false,
      isTracked: true,
      isUnion: true,
    },
  ],
  [
    SCHEMA_KEYWORD_THEN,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: false,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_ELSE,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: false,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_IF,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: false,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_NOT,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: false,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_DEPENDENT_SCHEMAS,
    {
      argument: SCHEMA_STEP_ARGUMENT_NAME,
      isMove: false,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_DEPENDENCIES,
    {
      argument: SCHEMA_STEP_ARGUMENT_NAME,
      isMove: false,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    'propertyNames',
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: false,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_PROPERTIES,
    {
      argument: SCHEMA_STEP_ARGUMENT_NAME,
      isMove: true,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    'patternProperties',
    {
      argument: SCHEMA_STEP_ARGUMENT_NAME,
      isMove: true,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    'additionalProperties',
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: true,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_UNEVALUATED_PROPERTIES,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: true,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_ITEMS,
    {
      argument: SCHEMA_KEYWORD_ITEMS,
      isMove: true,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_PREFIX_ITEMS,
    {
      argument: SCHEMA_STEP_ARGUMENT_INDEX,
      isMove: true,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: true,
      isTracked: true,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_UNEVALUATED_ITEMS,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: true,
      isTracked: false,
      isUnion: false,
    },
  ],
  [
    SCHEMA_KEYWORD_CONTAINS,
    {
      argument: SCHEMA_STEP_ARGUMENT_NONE,
      isMove: true,
      isTracked: false,
      isUnion: false,
    },
  ],
]);
