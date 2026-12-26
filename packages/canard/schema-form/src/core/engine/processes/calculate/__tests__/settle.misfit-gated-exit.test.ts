import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** Array items whose gated object child receives a number, which misfits it. */
const SCHEMA = {
  type: 'object',
  properties: {
    flag: { type: 'boolean' },
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          child: {
            type: 'object',
            properties: { value: { type: 'string' } },
            controls: { active: '#/flag' },
          },
        },
      },
    },
  },
} satisfies AuthoredSchema;

describe('misfits of array children that exit behind a closed gate', () => {
  it('M27 clears the active misfit paths and keeps the departed child misfit frozen', () => {
    runOnStepReference(SCHEMA, () => {
      const root = nodeFromJSONSchema({ jsonSchema: SCHEMA });
      const runtime = Reflect.get(root, 'runtime');
      root.setValue({
        flag: true,
        rows: Array.from({ length: 3 }, () => ({ child: 17 })),
      });
      const child = root.find('/rows/0/child')!;
      const before = child.misfits;
      root.find('/flag')!.setValue(false);
      expect(child.misfits).toEqual(before);
      expect(child.isMisfit).toBe(true);
      expect(Reflect.get(runtime, 'misfitPaths').size).toBe(0);
    });
  });
});
