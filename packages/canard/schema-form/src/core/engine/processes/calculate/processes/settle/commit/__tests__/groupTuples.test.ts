import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  FieldNodeEventType,
  SetValueOption,
} from '@/schema-form/core/surface';

/**
 * A group publishes the tuple of its members. The commit tells every group whose tuple changed, whatever else the form
 * declares: a group that is told only beside a handler shows the tuple of the load for as long as the form lives.
 */
const number = { type: 'number' };
const group = { virtual: { g: { fields: ['s', 't'] } } };
const members = { s: number, t: number };
const mount = (jsonSchema: object, defaultValue: unknown): FieldNode =>
  nodeFromJSONSchema({ jsonSchema, defaultValue } as Parameters<
    typeof nodeFromJSONSchema
  >[0]) as unknown as FieldNode;
/** The values a node told its subscribers, in order. */
const listen = (node: FieldNode | null): unknown[] => {
  const told: unknown[] = [];
  node?.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateValue) told.push(node.value);
  });
  return told;
};

it.each([
  [
    'beside a reference',
    {
      type: 'object',
      options: group,
      properties: { ...members, q: { $ref: '#/$defs/Q' } },
      $defs: { Q: number },
    },
    { s: 1 },
    '/g',
    { s: 2 },
  ],
  [
    'inside a referenced object',
    {
      type: 'object',
      properties: { a: { $ref: '#/$defs/A' } },
      $defs: { A: { type: 'object', options: group, properties: members } },
    },
    { a: { s: 1 } },
    '/a/g',
    { a: { s: 2 } },
  ],
  [
    'beside rows that refer to themselves',
    {
      type: 'object',
      options: group,
      properties: {
        ...members,
        rows: { type: 'array', items: { $ref: '#/$defs/R' } },
      },
      $defs: {
        R: {
          type: 'object',
          properties: {
            kids: { type: 'array', items: { $ref: '#/$defs/R' } },
          },
        },
      },
    },
    { s: 1 },
    '/g',
    { s: 2 },
  ],
])(
  'tells a group %s that a member changed',
  (_, schema, value, path, input) => {
    const root = mount(schema, value);
    const node = root.find(path);
    const told = listen(node);
    expect(node?.value).toEqual([1, undefined]);
    root.setValue(input as never, SetValueOption.Merge);
    expect(node?.value).toEqual([2, undefined]);
    expect(told).toEqual([[2, undefined]]);
  },
);

it('tells no group whose members kept their values', () => {
  const root = mount(
    {
      type: 'object',
      options: group,
      properties: { ...members, q: { $ref: '#/$defs/Q' } },
      $defs: { Q: number },
    },
    { s: 1, q: 1 },
  );
  const node = root.find('/g');
  const told = listen(node);
  const before = node?.value;
  root.setValue({ s: 1, q: 2 } as never, SetValueOption.Merge);
  expect(told).toEqual([]);
  expect(node?.value).toBe(before);
});
