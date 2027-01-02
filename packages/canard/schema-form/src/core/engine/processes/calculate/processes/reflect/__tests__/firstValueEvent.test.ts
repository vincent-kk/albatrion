import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../../../structures/blueprint';
import { FieldNodeEventType } from '../../../../../structures/record';
import {
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchSetValue,
  readFieldNodeRevision,
} from '../../../../dispatch';

const number = { type: 'number' } as const;
const schema: BlueprintSchema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      text: { type: 'string' },
      inner: { type: 'object', properties: { x: number } },
      list: { type: 'array', items: number },
    },
  },
};

it.each([
  ['pushed', {}, [1, 0, 0, 0]],
  ['pushed', { text: 'b' }, [1, 1, 0, 0]],
  ['pushed', { inner: {} }, [1, 0, 1, 0]],
  ['pushed', { inner: { x: 1 }, list: [] }, [1, 0, 1, 1]],
  ['inserted', {}, [1, 0, 0, 0]],
  ['inserted', { inner: { x: 1 } }, [1, 0, 1, 0]],
] as const)(
  'sends a value event for %s %j only to the fields with a value',
  (verb, value, counts) => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, [{ text: 'a' }]);
    if (verb === 'pushed') dispatchPush(root, value);
    else dispatchInsert(root, 0, value);
    const row = root.children![verb === 'pushed' ? 1 : 0];
    expect(
      [row, ...row.children!].map((node) =>
        readFieldNodeRevision(node, FieldNodeEventType.UpdateValue),
      ),
    ).toEqual(counts);
  },
);

it('sends the first value of an object that entered without one', () => {
  const { root } = createDispatchTree(schema);
  dispatchMount(root, []);
  dispatchPush(root, {});
  const inner = root.children![0].children![1];
  dispatchSetValue(inner, { x: 1 });
  expect(readFieldNodeRevision(inner, FieldNodeEventType.UpdateValue)).toBe(1);
});
