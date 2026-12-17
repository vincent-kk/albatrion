import { afterEach, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { dispatchMount, dispatchSetValue } from '../../../dispatch';
import { followStepReference } from '../fixtures/followStepReference';

afterEach(() => vi.restoreAllMocks());

/**
 * Containers whose address declares one kind only, written with a value of the other kind.
 * Addresses whose alternatives declare both kinds are covered by the reference's mixed container
 * tests in `referenceProjection.test.ts`.
 */
const forms: readonly (readonly [string, BlueprintSchema, unknown])[] = [
  [
    'an array root written with an empty object',
    { type: 'array', items: { type: 'number' } },
    {},
  ],
  [
    'a single array alternative written with an empty object',
    { oneOf: [{ type: 'array', items: { type: 'number' } }] },
    {},
  ],
  [
    'an object root written with an empty array',
    { type: 'object', properties: { a: { type: 'number' } } },
    [],
  ],
];

it.each(forms)(
  'reads the source of %s as written, as the reference does',
  (_label, schema, value) => {
    const follower = followStepReference(schema);
    try {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      dispatchSetValue(root, value);
      follower.check();
      expect(follower.outside).toBeUndefined();
      expect(follower.compared).toBe(2);
    } finally {
      follower.restore();
    }
  },
);
