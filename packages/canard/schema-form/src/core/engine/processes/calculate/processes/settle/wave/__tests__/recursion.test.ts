import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

describe('a form that refers to itself', () => {
  it.each([undefined, {}, { next: { next: {} } }])(
    'fails its load with the structure limit when nothing ends the recursion (%j)',
    (defaultValue) => {
      const schema: AuthoredSchema = {
        type: 'object',
        properties: { next: { $ref: '#' } },
      };
      expect(() =>
        nodeFromJSONSchema({ jsonSchema: schema, defaultValue }),
      ).toThrow(
        expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
      );
    },
  );

  it('opens a row for each supplied item', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        rows: { type: 'array', items: { $ref: '#' } },
      },
    };
    const { root, outputs } = replayInputs(
      schema,
      { id: 1, rows: [{ id: 2 }] },
      [{ push: ['/rows/0/rows', { id: 3 }] }],
    );
    expect(outputs[1]).toEqual({ id: 1, rows: [{ id: 2, rows: [{ id: 3 }] }] });
    expect(root.find('/rows/0/rows/0/rows/0')).toBeNull();
  });

  it('runs the formula of every row on the siblings of that row', () => {
    const branch = {
      type: 'object',
      properties: {
        amount: { type: 'number' },
        total: { type: 'number', controls: { derived: '../amount + 1' } },
        children: { type: 'array', items: { $ref: '#/$defs/branch' } },
      },
    };
    const { outputs } = replayInputs(
      { ...branch, $defs: { branch } } as AuthoredSchema,
      { amount: 1, children: [{ amount: 2, children: [{ amount: 3 }] }] },
      [],
    );
    expect(outputs).toEqual([
      {
        amount: 1,
        total: 2,
        children: [
          { amount: 2, total: 3, children: [{ amount: 3, total: 4 }] },
        ],
      },
    ]);
  });

  /** An object that ends its recursion with null, below two names. */
  const node = {
    type: ['object', 'null'],
    properties: {
      v: { type: 'number' },
      left: { $ref: '#/$defs/node' },
      right: { $ref: '#/$defs/node' },
    },
  };
  const treeOf = (value: object) =>
    ({
      type: 'object',
      properties: { memo: { type: 'number' }, ...value },
      $defs: { node },
    }) as AuthoredSchema;
  const tree = treeOf({ t: { $ref: '#/$defs/node' } });
  const leaf = (v: number) => ({ v, left: null, right: null });

  // The outputs are answers of the model.
  it('shows nothing below a null that replaces an object', () => {
    const { root, outputs } = replayInputs(
      tree,
      { t: { v: 1, left: leaf(2), right: leaf(3) } },
      [{ set: ['/t/left', null] }, { merge: { t: null } }],
    );
    expect(outputs.slice(1)).toEqual([
      { t: { v: 1, left: null, right: leaf(3) } },
      { t: null },
    ]);
    expect(root.find('/t')!.children ?? []).toEqual([]);
  });

  it('lists the children of a null name no more and those of its neighbour as before', () => {
    const { root } = replayInputs(
      tree,
      { t: { v: 1, left: leaf(2), right: leaf(3) } },
      [{ set: ['/t/left', null] }],
    );
    const paths = (at: string) =>
      root.find(at)!.children?.map(({ path }) => path) ?? [];
    expect(paths('/t')).toEqual(['/t/v', '/t/left', '/t/right']);
    expect(paths('/t/left')).toEqual([]);
    expect(paths('/t/right')).toEqual([
      '/t/right/v',
      '/t/right/left',
      '/t/right/right',
    ]);
  });

  it('goes on after a row of three levels came and went', () => {
    const { outputs } = replayInputs(
      treeOf({ rows: { type: 'array', items: { $ref: '#/$defs/node' } } }),
      { memo: 1, rows: [] },
      [
        {
          push: [
            '/rows',
            { v: 1, left: { v: 2, left: leaf(3), right: null }, right: null },
          ],
        },
        { remove: ['/rows', 0] },
        { set: ['/memo', 7] },
        { push: ['/rows', leaf(4)] },
      ],
    );
    expect(outputs.slice(2)).toEqual([
      { memo: 1 },
      { memo: 7 },
      { memo: 7, rows: [leaf(4)] },
    ]);
  });
});
