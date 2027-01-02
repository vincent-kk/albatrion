import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

const number = { type: 'number' } as const;
const formula = (derived: string) => ({ ...number, controls: { derived } });

it('publishes an object whose only readers live in repeated property regions', () => {
  const a = { $ref: '#/$defs/a' } as const;
  const b = { $ref: '#/$defs/b' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        m: { type: ['object', 'null'], properties: { v: number } },
        t: b,
      },
      $defs: {
        b: { type: ['object', 'null'], properties: { n: a } },
        a: {
          type: ['object', 'null'],
          properties: { d: formula('(/m)?.v ?? 0'), n: b },
        },
      },
    },
    defaultValue: { m: { v: 1 }, t: { n: { n: { n: { n: null } } } } },
  });
  const values = () =>
    ['/t/n/d', '/t/n/n/n/d'].map((path) => root.find(path)!.value);
  expect(values()).toEqual([1, 1]);
  root.find('/m/v')!.setValue(6);
  expect(values()).toEqual([6, 6]);
  root.find('/m')!.setValue(null);
  expect(values()).toEqual([0, 0]);
});

it.each([false, true])(
  'uses every parent when the recursive property is first: %s',
  (first) => {
    const a = { $ref: '#/$defs/a' } as const;
    const m = { $ref: '#/$defs/b' } as const;
    const n = { type: 'array', items: m } as const;
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { n: { type: 'array', items: a } },
        $defs: {
          a: {
            type: ['object', 'null'],
            properties: first ? { m, n } : { n, m },
          },
          b: {
            type: ['object', 'null'],
            properties: {
              r: { type: 'array', items: number },
              d: formula('../../../../n/0/n/0/r/0 + 1'),
              n: a,
            },
          },
        },
      },
      defaultValue: {
        n: [{ n: [{ r: [3], n: null }], m: { r: [4], n: null } }],
      },
    });
    expect(root.find('/n/0/m/d')!.value).toBe(4);
    root.find('/n/0/n/0/r/0')!.setValue(6);
    expect(root.find('/n/0/m/d')!.value).toBe(7);
  },
);

it('continues through keys declared only on the outer parent', () => {
  const rows = { type: 'array', items: { $ref: '#/$defs/node' } } as const;
  const row = (x: number) => ({
    v: 1,
    x,
    r: [x],
    box: { n: x },
    rows: [{ v: 2 }],
  });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        x: number,
        r: { type: 'array', items: number },
        box: { type: 'object', properties: { n: number } },
        rows,
      },
      $defs: {
        node: {
          type: 'object',
          properties: {
            v: number,
            rows,
            d: formula('../../../r/0 + 1'),
            leaf: formula('../../../x + 1'),
            nested: formula('../../../box/n + 1'),
          },
        },
      },
    },
    defaultValue: { x: 1, r: [1], box: { n: 1 }, rows: [row(5)] },
  });
  const values = () =>
    ['d', 'leaf', 'nested'].map(
      (name) => root.find('/rows/0/rows/0/' + name)!.value,
    );
  expect(values()).toEqual([6, 6, 6]);
  root.find('/rows/0')!.setValue(row(8));
  expect(values()).toEqual([9, 9, 9]);
});
