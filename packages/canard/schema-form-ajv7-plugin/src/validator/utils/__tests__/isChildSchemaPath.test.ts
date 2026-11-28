import { describe, expect, it } from 'vitest';

import { isChildSchemaPath } from '../isChildSchemaPath';

/**
 * Keywords followed by an authored name or a tuple position. The AJV 6, 7 and 8 plugins read
 * the same list, so one validator error becomes the same normalized issue in each; a change
 * here is a change in all three packages.
 */
const NAMING_KEYWORDS = [
  'properties',
  'patternProperties',
  'definitions',
  'dependencies',
  '$defs',
  'dependentSchemas',
  'prefixItems',
];

/** Keywords whose last step places one child schema, then keywords that do not. */
const STEP_KEYWORDS = [
  'properties',
  'patternProperties',
  'items',
  'prefixItems',
  'additionalProperties',
  'contains',
  'not',
];

describe('isChildSchemaPath', () => {
  it('reads a definition named like a child keyword as a name, not as a step', () => {
    expect(isChildSchemaPath('#/$defs/properties/false schema')).toBe(false);
    expect(isChildSchemaPath('#/$defs/items/false schema')).toBe(false);
    expect(isChildSchemaPath('#/dependentSchemas/items/false schema')).toBe(
      false,
    );
  });

  it('reads a child step under a named container', () => {
    expect(isChildSchemaPath('#/$defs/x/properties/a/false schema')).toBe(true);
    expect(
      isChildSchemaPath('#/dependentSchemas/k/properties/a/false schema'),
    ).toBe(true);
    expect(isChildSchemaPath('#/prefixItems/0/false schema')).toBe(true);
    expect(isChildSchemaPath('#/prefixItems/0/items/false schema')).toBe(true);
  });

  it('skips the name after exactly the shared naming keywords', () => {
    expect(
      [...NAMING_KEYWORDS, 'allOf', 'items'].map((keyword) =>
        isChildSchemaPath(`#/${keyword}/properties/x/false schema`),
      ),
    ).toEqual([false, false, false, false, false, false, false, true, true]);
  });

  it('places a child after exactly the shared child keywords', () => {
    expect(
      STEP_KEYWORDS.map((keyword) =>
        isChildSchemaPath(`#/${keyword}/false schema`),
      ),
    ).toEqual([true, true, true, true, false, false, false]);
  });
});
