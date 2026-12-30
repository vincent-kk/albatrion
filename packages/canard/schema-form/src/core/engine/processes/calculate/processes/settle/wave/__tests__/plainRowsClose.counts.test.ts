import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { isArrayNode } from '@/schema-form/core/surface';

const asked = vi.hoisted(() => ({ rows: 0, names: 0 }));
vi.mock('../utils/structure/settleFlips/closeRows', async (load) => {
  const actual = await load<typeof import('../utils/structure/settleFlips/closeRows')>();
  return {
    closeRows: (...given: Parameters<typeof actual.closeRows>) => {
      asked.rows++;
      return actual.closeRows(...given);
    },
  };
});
vi.mock('../utils/structure/settleFlips/closeNames', async (load) => {
  const actual = await load<typeof import('../utils/structure/settleFlips/closeNames')>();
  return {
    closeNames: (...given: Parameters<typeof actual.closeNames>) => {
      asked.names++;
      return actual.closeNames(...given);
    },
  };
});

const number = { type: 'number' };
const open = (list: unknown, value: unknown) => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { on: number, list } } as unknown as AuthoredSchema,
    defaultValue: { on: 1, list: value } as never,
  });
  asked.rows = 0;
  asked.names = 0;
  return root;
};

it('does not ask what a field showed before where its address has one kind of node, however many rows appear', () => {
  const root = open({ type: 'array', items: { type: 'object', properties: { v: number, inner: { type: 'array', items: number } } } }, []);
  const list = root.find('/list');
  if (!isArrayNode(list)) throw new Error('Expected a list');
  for (let row = 0; row < 8; row++) list.push({ v: row, inner: [1, 2] });
  expect(root.find('/list/7/inner/1')!.value).toBe(2);
  expect(asked).toEqual({ rows: 0, names: 0 });
});

it('asks it of a field that shows a list or names, whichever its value is', () => {
  const root = open({ allOf: [{ items: number }, { properties: { x: number } }] }, [1, 2]);
  root.find('/list')!.setValue({ x: 1 } as never);
  root.find('/list')!.setValue([3] as never);
  expect(asked.rows).toBeGreaterThan(0);
  expect(asked.names).toBeGreaterThan(0);
});
