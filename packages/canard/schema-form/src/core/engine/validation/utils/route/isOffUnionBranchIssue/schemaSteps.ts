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
    'allOf',
    { argument: 'index', isMove: false, isTracked: true, isUnion: false },
  ],
  [
    'anyOf',
    { argument: 'index', isMove: false, isTracked: true, isUnion: true },
  ],
  [
    'oneOf',
    { argument: 'index', isMove: false, isTracked: true, isUnion: true },
  ],
  [
    'then',
    { argument: 'none', isMove: false, isTracked: true, isUnion: false },
  ],
  [
    'else',
    { argument: 'none', isMove: false, isTracked: true, isUnion: false },
  ],
  ['if', { argument: 'none', isMove: false, isTracked: false, isUnion: false }],
  [
    'not',
    { argument: 'none', isMove: false, isTracked: false, isUnion: false },
  ],
  [
    'dependentSchemas',
    { argument: 'name', isMove: false, isTracked: false, isUnion: false },
  ],
  [
    'dependencies',
    { argument: 'name', isMove: false, isTracked: false, isUnion: false },
  ],
  [
    'propertyNames',
    { argument: 'none', isMove: false, isTracked: false, isUnion: false },
  ],
  [
    'properties',
    { argument: 'name', isMove: true, isTracked: true, isUnion: false },
  ],
  [
    'patternProperties',
    { argument: 'name', isMove: true, isTracked: false, isUnion: false },
  ],
  [
    'additionalProperties',
    { argument: 'none', isMove: true, isTracked: false, isUnion: false },
  ],
  [
    'unevaluatedProperties',
    { argument: 'none', isMove: true, isTracked: false, isUnion: false },
  ],
  [
    'items',
    { argument: 'items', isMove: true, isTracked: true, isUnion: false },
  ],
  [
    'prefixItems',
    { argument: 'index', isMove: true, isTracked: true, isUnion: false },
  ],
  [
    'additionalItems',
    { argument: 'none', isMove: true, isTracked: true, isUnion: false },
  ],
  [
    'unevaluatedItems',
    { argument: 'none', isMove: true, isTracked: false, isUnion: false },
  ],
  [
    'contains',
    { argument: 'none', isMove: true, isTracked: false, isUnion: false },
  ],
]);
