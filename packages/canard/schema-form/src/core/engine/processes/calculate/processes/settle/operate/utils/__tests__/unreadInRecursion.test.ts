import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const level = {
  type: ['object', 'null'],
  properties: {
    box: { type: 'object', properties: { y: number } },
    next: { $ref: '#/$defs/T' },
  },
};

it.each([
  ['the level itself', '/top/next/next', { next: null }],
  ['the level above', '/top/next', { next: { next: null } }],
])(
  'ends a source no field reads in an opened level when a write gives %s the value it shows',
  (_, address, shown) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { top: { $ref: '#/$defs/T' } },
        $defs: { T: level },
      } as any,
      defaultValue: {
        top: { next: { next: { box: 'no object', next: null } } },
      },
    }) as unknown as FieldNode;
    const field = () => root.find('/top/next/next/box')!;
    expect(field().isMisfit).toBe(true);
    root.find(address)!.setValue({ ...shown } as never);
    expect(field().isMisfit).toBe(false);
  },
);
