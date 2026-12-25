import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
type ListNode = Extract<FieldNode, { type: 'array' }>;
/** Open a form with an object root. */
const open = (
  properties: NonNullable<AuthoredSchema['properties']>,
  defaultValue: object,
) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties },
    defaultValue,
  }) as FieldNode;

it('lists the undeclared keys of a hidden object among its kept values', () => {
  const form = open(
    {
      on: number,
      c: {
        type: 'object',
        controls: { active: '../on === 1' },
        properties: { k: number },
        allOf: [
          { controls: { active: './k === 1' }, properties: { v: number } },
        ],
      },
    },
    { on: 0, c: { k: 2, v: 5 } },
  );
  expect(form.inactiveValues).toEqual([{ path: '/c', value: { k: 2, v: 5 } }]);
  form.find('/on')!.setValue(1);
  expect(form.outputValue).toEqual({ on: 1, c: { k: 2, v: 5 } });
});

it('shows in the source of a list the key a row holds for its hidden field', () => {
  const form = open(
    {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            on: number,
            x: { ...number, controls: { active: '../on === 1' } },
          },
        },
      },
    },
    { rows: [{ on: 1, x: 5 }] },
  );
  form.find('/rows/0/on')!.setValue(0);
  form.find('/rows/0')!.setValue({ x: 9 }, SetValueOption.Merge);
  expect(form.outputValue).toEqual({ rows: [{ on: 0, x: 9 }] });
  expect(form.find('/rows')!.source).toEqual([{ on: 0, x: 9 }]);
  form.find('/rows/0/on')!.setValue(1);
  expect(form.find('/rows')!.source).toEqual([{ on: 1, x: 5 }]);
});

it.each([
  ['without a condition', {}],
  [
    'with a condition',
    { z: { ...number, controls: { active: '../y === 1' } } },
  ],
])(
  'keeps the default value of a field a reset ends, in a form %s',
  (_, more) => {
    const form = open(
      {
        y: number,
        o: {
          type: ['object', 'null'],
          properties: { a: { type: 'string' } },
        },
        ...more,
      },
      { o: { a: 'x' } },
    );
    const ended = form.find('/o/a')!;
    reloadFieldNodeForm(form, { o: null });
    expect(form.find('/o/a')).toBeNull();
    expect(ended.defaultValue).toBe('x');
  },
);

it('returns the same undeclared rows after a write of equal data', () => {
  const form = open(
    { m: number, l: { type: 'array', prefixItems: [number] } },
    { m: 1, l: [1, { a: 1 }, 3] },
  );
  const { extras } = form.find('/l')!;
  form.setValue({ m: 2, l: [1, { a: 1 }, 3] });
  expect(form.find('/l')!.extras).toBe(extras);
  form.setValue({ m: 2, l: [1, { a: 2 }, 3] });
  expect(form.find('/l')!.extras).toEqual([{ a: 2 }, 3]);
});

it.each([
  ['pop', (list: ListNode) => list.pop(), [{ k: 0 }]],
  ['remove', (list: ListNode) => list.remove(0), [{ k: 2 }]],
  [
    'push',
    (list: ListNode) => list.push(undefined),
    [{ k: 0 }, { k: 2 }, undefined],
  ],
])(
  'shows the rows a list with declarations in conflict holds after %s',
  (_, act, rows) => {
    const form = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: { on: number, k: number },
        allOf: [
          {
            controls: { active: './on === 1' },
            properties: {
              rows: {
                type: 'array',
                items: { type: 'object', properties: { k: number } },
              },
            },
          },
          {
            controls: { active: './k === 1' },
            properties: { rows: { type: 'object', properties: { k: number } } },
          },
        ],
      },
      defaultValue: { on: 1, k: 1, rows: [{ k: 0 }, { k: 2 }] },
    }) as FieldNode;
    // The conflict is told once the form shows what it holds.
    expect(() => mountFieldNode(form)).toThrow();
    const list = form.find('/rows') as ListNode;
    // An edit that changes the rows of a list in conflict tells the conflict again.
    expect(() => act(list)).toThrow('conflict');
    expect(list.source).toEqual(rows);
  },
);
