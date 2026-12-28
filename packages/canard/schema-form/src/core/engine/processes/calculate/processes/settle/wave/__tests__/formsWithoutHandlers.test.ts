import { expect, it, vi } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type * as folding from '../utils/install/proposal/foldWrite';

/** How many requests were folded into a proposal. */
const folded = vi.hoisted(() => ({ count: 0 }));
vi.mock('../utils/install/proposal/foldWrite', async (load) => {
  const { foldWrite } = await load<typeof folding>();
  return {
    foldWrite: (...call: Parameters<typeof foldWrite>) => {
      folded.count++;
      return foldWrite(...call);
    },
  };
});

const number = { type: 'number' };
const formula = (derived: string) => ({ ...number, controls: { derived } });
const x = { $ref: '#/$defs/node' };

/** A recursive form keeps the record of automatic writes too, so the record does not tell whether a handler exists. */
it.each([
  ['a form without a handler', {}, 0],
  ['a recursive form without a handler', { x }, 0],
  [
    'a form with a handler that does not run',
    { h: { ...number, controls: { inject: () => ({}) } } },
    2,
  ],
])(
  'folds the requests of formulas only beside a handler: %s',
  (_, more, count) => {
    const node = { type: ['object', 'null'], properties: { next: x } };
    const properties = {
      s: number,
      a: formula('../s + 1'),
      b: formula('../s + 2'),
    };
    const root = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: { ...properties, ...more },
        $defs: { node },
      } as any,
      defaultValue: { s: 1, x: null },
    }) as unknown as FieldNode;
    mountFieldNode(root);
    folded.count = 0;
    root.find('/s')!.setValue(5);
    expect(root.outputValue).toMatchObject({ s: 5, a: 6, b: 7 });
    expect(folded.count).toBe(count);
  },
);
