import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** Items that each hold a nested string array. */
const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: { tags: { type: 'array', items: { type: 'string' } } },
  },
} satisfies AuthoredSchema;

describe('the load snapshot when nested arrays resize', () => {
  it('keeps the load data and its nested references when sibling arrays resize', () => {
    const shared = { tags: ['a'] };
    const snapshot = [
      shared,
      { tags: ['b', 'c'] },
      { tags: ['d'] },
      { tags: ['e'] },
      shared,
    ];
    const written = [
      { tags: ['x', 'y'] },
      { tags: ['z'] },
      { tags: ['q', 'r', 's'] },
      { tags: ['e'] },
      { tags: ['a'] },
    ];
    runOnStepReference(SCHEMA, () => {
      const root = nodeFromJSONSchema({
        jsonSchema: SCHEMA,
        defaultValue: snapshot,
      });
      root.resetSubtree();
      root.setValue(written);
      expect(root.find('/0/tags/1')?.defaultValue).toBeUndefined();
      expect(root.find('/1/tags/0')?.defaultValue).toBe('b');
      expect(root.find('/2/tags/2')?.defaultValue).toBeUndefined();
    });
  });
});
