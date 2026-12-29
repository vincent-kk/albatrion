import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import { orderHandlerNames } from '../../../prepare/utils/buildGraphInput/orderHandlerNames';

it.each([
  ['a fragment that names it first applies', 1, ['f', 'e']],
  ['that fragment does not apply', 0, ['e', 'f']],
])('asks the handler of a field by its first place where %s', (_title, on, order) => {
  const calls: unknown[] = [];
  const number = { type: 'number' };
  const handled = {
    ...number,
    controls: { inject: (value: unknown) => void calls.push(value === 1 ? 'e' : 'f') },
  };
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { target: { type: 'object', properties: { y: number, e: handled } } },
      properties: {
        on: number,
        o: {
          allOf: [
            { controls: { active: '/on === 1' }, properties: { f: number } },
            { $ref: '#/$defs/target', properties: { w: number, f: handled } },
          ],
        },
      },
    } as AuthoredSchema,
    defaultValue: { on, o: { e: 1, f: 2 } },
  });
  expect(calls).toEqual(order);
});

// The model runs y before z: the table holds the form as `placed-handlers-review/bare/typed`.
it('gives a handler of a piece the rank of that piece where a closed piece of the target has the same one', () => {
  const calls: string[] = [];
  const handled = (name: string) => ({
    type: 'number',
    controls: { inject: () => void calls.push(name) },
  });
  const list = (properties: object) => ({
    properties: { m: { type: 'array', items: { type: 'object', properties } } },
  });
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { D: { allOf: [{ controls: { active: false }, ...list({}) }] } },
      allOf: [
        { $ref: '#/$defs/D' },
        {
          $ref: '#/$defs/D',
          ...list({ y: handled('y') }),
          allOf: [list({ z: handled('z') })],
        },
      ],
    } as AuthoredSchema,
    defaultValue: { m: [{}] } as never,
  });
  expect(calls).toEqual(['y', 'z']);
});

// The model gives these orders: the table holds the forms as `handlers-by-way/row/target`.
it.each([
  { place: 'beside', a: 0, order: ['z', 'y'] },
  { place: 'beside', a: 1, order: ['y', 'z'] },
  { place: 'before', a: 0, order: ['z', 'y'] },
  { place: 'before', a: 1, order: ['z', 'y'] },
])(
  'runs the handler of a definition where its last open way stands: a way $place the reference, a = $a',
  ({ place, a, order }) => {
    const calls: string[] = [];
    const list = (name: string) => ({
      m: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            [name]: {
              type: 'number',
              controls: { inject: () => void calls.push(name) },
            },
          },
        },
      },
    });
    const nullable = { type: ['object', 'null'] };
    const use = { $ref: '#/$defs/D', properties: list('y') };
    const other = { controls: { active: '/a === 1' }, $ref: '#/$defs/D' };
    nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: { type: 'number' },
          p:
            place === 'beside'
              ? { ...use, allOf: [other] }
              : { ...nullable, allOf: [other, use] },
        },
        $defs: { D: { ...nullable, properties: list('z') } },
      } as AuthoredSchema,
      defaultValue: { a, p: { m: [{ y: 1, z: 1 }] } } as never,
    });
    expect(calls).toEqual(order);
  },
);

it('numbers nothing for an object that one declaration describes', () => {
  const declaration = { id: 1, order: [], schema: { properties: { b: {}, a: {} } } };
  const only = { host: { climbSteps: 0 }, authored: { declaration } };
  expect(
    orderHandlerNames([only as unknown as ContributionInput]),
  ).toBeUndefined();
});
