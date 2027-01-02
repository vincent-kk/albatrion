import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { e: number } };
const isNoSeven = (path: string) => `${path} !== undefined && ${path} !== 7`;

type Listing = FieldNode & Record<'insert', (...parameters: unknown[]) => unknown>;

/** Open a form with `k` in rows and names and a field `z` below a condition; `openings` counts the times that `z` has shown. */
const open = (
  active: string,
  pieces: object[],
  value: object,
  below?: 'list',
) => {
  const counted = { openings: 0 };
  const inject = () => void counted.openings++;
  const holder = {
    type: 'object',
    allOf: pieces.map((k) => ({ properties: { k } })),
  };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      ...(below ? { type: 'object' } : holder),
      properties: {
        z: { ...number, default: 5, controls: { active, inject } },
        ...(below && { list: { type: 'array', items: holder } }),
      },
    } as unknown as AuthoredSchema,
    defaultValue: value,
  }) as FieldNode;
  return { root, counted };
};

describe.each([
  ['rows', [rows, names]],
  ['names', [names, rows]],
])(
  'a condition below a field whose value chooses the node, %s first',
  (_, pieces) => {
    it.each<[string, string, object, object]>([
      ['a list where nothing was', '/k/0', {}, { k: ['7'] }],
      ['a list over names', '/k/0', { k: { e: 1 } }, { k: ['7'] }],
      ['names over a list', '/k/e', { k: [1] }, { k: { e: '7' } }],
    ])('reads %s as its field converts it', (_case, path, held, value) => {
      for (const mode of [
        SetValueOption.Merge,
        SetValueOption.Overwrite,
      ] as const) {
        const { root, counted } = open(isNoSeven(path), pieces, held);
        const before = counted.openings;
        root.setValue(value as never, mode);
        expect(root.find(path)?.value).toBe(7);
        expect(counted.openings - before).toBe(0);
      }
    });

    it('reads the value of a new row so', () => {
      const { root, counted } = open(
        isNoSeven('/list/0/k/0'),
        pieces,
        { list: [] },
        'list',
      );
      (root.find('/list') as Listing).insert(0, { k: ['7'] });
      expect(root.outputValue).toEqual({ list: [{ k: [7] }] });
      expect(counted.openings).toBe(0);
    });

    it.each(['', '/k'])('reads a load and a reset of "%s" so', (at) => {
      const { root, counted } = open(isNoSeven('/k/0'), pieces, { k: ['7'] });
      expect(counted.openings).toBe(0);
      root.find('/k')!.setValue({ e: 1 } as never);
      root.find(at)!.resetSubtree();
      expect(root.outputValue).toEqual({ k: [7] });
      expect(counted.openings).toBe(0);
    });

    // `null` is no number, so the row reads as vacant and `z` stays. Read as the value stands, it leaves for the handler to miss.
    it('shows a handler of the input what the condition gives', () => {
      const seen: unknown[] = [];
      const inject = (_value: unknown, { rootValue }: { rootValue: object }) =>
        void seen.push(rootValue);
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            w: { ...number, controls: { inject } },
            z: {
              ...number,
              default: 5,
              controls: { active: '/k/0 === undefined' },
            },
          },
          allOf: pieces.map((k) => ({ properties: { k } })),
        } as unknown as AuthoredSchema,
        defaultValue: {},
      }) as FieldNode;
      seen.length = 0;
      root.setValue({ w: 1, k: [null] } as never, SetValueOption.Merge);
      expect(seen).toEqual([{ w: 1, z: 5, k: [undefined] }]);
    });
  },
);

/** The row leaves the fixed place, whose declarations keep the layout of what stood there last, and comes back to it. */
it.each(['/rows/0/p/0 !== 7', '/rows/0/p/0 === undefined'])(
  'gives a row that comes back its own list while %s decides whether the list has rows',
  (active) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            prefixItems: [
              {
                type: 'object',
                allOf: [
                  { controls: { active }, properties: { p: rows } },
                  { properties: { p: names } },
                ],
              },
            ],
            items: { type: 'object' },
          },
        },
      } as unknown as AuthoredSchema,
      defaultValue: { rows: [{ p: [7, 8] }] },
    }) as FieldNode;
    const list = root.find('/rows') as Listing & {
      remove(index: number): unknown;
    };
    list.insert(0, { p: { e: 1 } });
    list.remove(0);
    expect(root.outputValue).toEqual({ rows: [{ p: [7, 8] }] });
  },
);
