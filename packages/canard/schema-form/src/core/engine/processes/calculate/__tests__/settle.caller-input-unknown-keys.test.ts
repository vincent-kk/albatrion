import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode } from '@/schema-form/core/surface';

import { step } from '../../../__tests__/step-reference/step';

it.each([
  {
    name: 'tuple push without a tail template',
    schema: { type: 'array', prefixItems: [{ type: 'number' }] },
    verb: 'push',
    nested: false,
  },
  {
    name: 'tuple insertion without a tail template',
    schema: { type: 'array', prefixItems: [{ type: 'number' }] },
    verb: 'insert',
    nested: false,
  },
  {
    name: 'an undeclared object nested in a declared item',
    schema: {
      type: 'array',
      prefixItems: [
        { type: 'number' },
        { type: 'object', properties: { declared: { type: 'string' } } },
      ],
    },
    verb: 'push',
    nested: true,
  },
  {
    name: 'a terminal array item',
    schema: { type: 'array', options: { terminal: true } },
    verb: 'push',
    nested: false,
  },
] as const)(
  'ignores a hidden unknown key in $name',
  ({ schema, verb, nested }) => {
    const hidden = vi.fn(() => {
      throw Error('read hidden key');
    });
    const extra = Object.defineProperty({}, 'hidden', { get: hidden });
    const value = nested ? { extra } : extra;
    const loaded = step(schema, undefined, { kind: 'load', value: [0] });
    const reference = step(
      schema,
      loaded.state,
      verb === 'push'
        ? { kind: 'push', path: '', value }
        : { kind: 'insert', path: '', index: 1, value },
    );
    const expected = [0, nested ? { extra: {} } : {}];
    expect(reference.readings.get('')?.output).toEqual(expected);
    expect(hidden).not.toHaveBeenCalled();

    const { root } = makeFieldNodeTree(schema);
    mountFieldNode(root, [0]);
    if (root.type !== 'array') throw Error('Expected an array node');
    if (verb === 'push') root.push(value);
    else root.insert(1, value);

    expect(root.outputValue).toEqual(expected);
    expect(hidden).not.toHaveBeenCalled();
  },
);

it('reads a throwing hidden getter once when the item declares its key', () => {
  const schema = {
    type: 'array',
    items: { type: 'object', properties: { declared: { type: 'string' } } },
  } as const;
  const failure = Error('read declared key');
  const getter = vi.fn(() => {
    throw failure;
  });
  const value = Object.defineProperty({}, 'declared', { get: getter });
  const loaded = step(schema, undefined, { kind: 'load', value: [] });
  expect(() =>
    step(schema, loaded.state, { kind: 'push', path: '', value }),
  ).toThrow(failure);
  expect(getter).toHaveBeenCalledTimes(1);
  getter.mockClear();

  const { root } = makeFieldNodeTree(schema);
  mountFieldNode(root, []);
  if (root.type !== 'array') throw Error('Expected an array node');
  expect(() => root.push(value)).toThrow(failure);
  expect(getter).toHaveBeenCalledTimes(1);
});
