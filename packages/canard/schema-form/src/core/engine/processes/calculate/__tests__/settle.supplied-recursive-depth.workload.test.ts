import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { reloadFieldNodeForm as resetForm } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import { ValidationMode } from '../../../foundations/types/state';

/** A recursive list whose every item is a list one field below the list that holds it. */
const schema = {
  $defs: { list: { type: 'array', items: { $ref: '#/$defs/list' } } },
  $ref: '#/$defs/list',
} satisfies JSONSchema;

/** One level of the recursive form's value; the innermost level is an empty list. */
type Link = Link[];

/**
 * Build supplied input whose innermost empty list sits `depth` fields below the root.
 * @param depth - Number of nested single-item lists, zero or more
 * @returns The nested value
 */
const chain = (depth: number): Link => {
  let value: Link = [];
  for (let level = 0; level < depth; level++) value = [value];
  return value;
};

/**
 * Mount the recursive form with a validator, so validation reads every level.
 * @param defaultValue - Supplied input of the mount
 * @returns The mounted root
 */
const mount = (defaultValue: Link) =>
  nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue,
    validationMode: ValidationMode.OnChange,
    validator: createTestValidator(),
  });

/**
 * Read the depth of the deepest published field.
 * @param root - Mounted root
 * @returns The largest field depth below the root
 */
const deepestDepth = (root: ReturnType<typeof mount>): number => {
  let deepest = 0;
  root.visitSubtree((node) => {
    deepest = Math.max(deepest, node.depth);
  });
  return deepest;
};

describe('supplied recursive input at the depth limit of 512', () => {
  it('mounts, writes, resets the form with and reads input exactly 512 fields deep', () => {
    const root = mount(chain(512));
    expect(deepestDepth(root)).toBe(512);
    expect(root.value).toEqual(chain(512));
    root.setValue(chain(2));
    expect(deepestDepth(root)).toBe(2);
    root.setValue(chain(512));
    expect(deepestDepth(root)).toBe(512);
    expect(root.value).toEqual(chain(512));
    root.setValue(chain(2));
    resetForm(root, chain(512));
    expect(deepestDepth(root)).toBe(512);
    expect(root.value).toEqual(chain(512));
  });

  it('refuses input 513 fields deep at the mount, a write and a form reset', () => {
    expect(() => mount(chain(513))).toThrow(
      expect.objectContaining({ code: FormErrorCode.RecursiveShapeDiverged }),
    );
    const root = mount(chain(2));
    expect(() => root.setValue(chain(513))).toThrow(
      expect.objectContaining({ code: FormErrorCode.RecursiveShapeDiverged }),
    );
    expect(deepestDepth(root)).toBe(512);
    root.setValue(chain(2));
    expect(() => resetForm(root, chain(513))).toThrow(
      expect.objectContaining({ code: FormErrorCode.RecursiveShapeDiverged }),
    );
    expect(deepestDepth(root)).toBe(512);
  });
});
