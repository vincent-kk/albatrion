import { expect, it } from 'vitest';

import {
  buildFieldNodeTree,
  isArrayNode,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { Schema } from '../../../../__tests__/step-reference/types';
import { compareSelectedFieldHistory } from '../fixtures/compareSelectedFieldHistory';
import { namedAlternatives } from '../fixtures/namedAlternatives';
import { itemAlternatives } from './fixtures/itemAlternatives';

/** The object route declares a named child. */
const object: Schema = {
  type: 'object',
  properties: { x: { type: 'number' } },
};

/** The array route declares positions at the same address. */
const array: Schema = { type: 'array', items: { type: 'number' } };

/** Both authoring orders preserve the same named and indexed structure. */
const orders = [
  {
    order: 'object first',
    left: object,
    right: array,
    objectFlag: 'a',
    arrayFlag: 'b',
  },
  {
    order: 'array first',
    left: array,
    right: object,
    objectFlag: 'b',
    arrayFlag: 'a',
  },
];

it.each(orders)(
  'uses the static address kind in a named conflict ($order)',
  ({ left, right, objectFlag, arrayFlag }) => {
    const isObjectFirst = objectFlag === 'a';
    const root = buildFieldNodeTree({
      jsonSchema: namedAlternatives(left, right),
      defaultValue: {
        [objectFlag]: true,
        [arrayFlag]: false,
        shared: { x: 1 },
      },
    });
    mountFieldNode(root);
    const read = () => [
      root.find('/shared')?.type,
      root.find('/shared')?.value,
    ];
    const turn = (flag: string, value: boolean) =>
      root.find('/' + flag)!.setValue(value);
    const conflict = expect.objectContaining({
      code: FormErrorCode.SharedNodeConflict,
    });
    expect(read()).toEqual(['object', { x: 1 }]);
    expect(() => turn(arrayFlag, true)).toThrow(conflict);
    // Two types without a common one leave the field without a value.
    expect(read()).toEqual([isObjectFirst ? 'object' : 'array', undefined]);
    turn(objectFlag, false);
    expect(read()).toEqual(['array', undefined]);
    const shared = root.find('/shared');
    if (!isArrayNode(shared)) throw new Error('Expected an array');
    shared.push(2);
    expect(read()).toEqual(['array', [2]]);
    expect(() => turn(objectFlag, true)).toThrow(conflict);
    expect(read()).toEqual([isObjectFirst ? 'object' : 'array', undefined]);
  },
);

it.each(orders)(
  'uses the static address kind in an item conflict ($order)',
  ({ left, right, order }) => {
    const schema = itemAlternatives(left, right);
    const value = { a: true, b: true, list: [{ x: 1 }] };
    if (order === 'object first')
      return void compareSelectedFieldHistory(schema, [
        { kind: 'load', value },
      ]);
    // The array has no value, where the reference reads an empty one. `x` is the original of the object's field.
    const root = buildFieldNodeTree({
      jsonSchema: schema,
      defaultValue: value,
    });
    expect(() => mountFieldNode(root)).toThrow('conflict');
    const item = root.find('/list/0');
    expect([item?.type, item?.isMisfit, item?.source]).toEqual([
      'array',
      true,
      {},
    ]);
  },
);

it('does not publish the type of an unselected route in a scalar conflict', () => {
  compareSelectedFieldHistory(
    {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        c: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './a' },
          properties: { shared: { type: 'string' } },
        },
        {
          controls: { active: './b' },
          properties: { shared: { type: 'number' } },
        },
        {
          controls: { active: './c' },
          properties: { shared: { type: 'boolean' } },
        },
      ],
    },
    [{ kind: 'load', value: { a: false, b: true, c: true, shared: 1 } }],
  );
});

it('keeps the order of the selected type list', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['number', 'string'] },
      { type: ['string', 'number'] },
    ),
    [{ kind: 'load', value: { a: false, b: true, shared: '1' } }],
  );
});

it('keeps null in its selected position within a type list', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['string', 'number'] },
      { type: ['null', 'string', 'number'] },
    ),
    [{ kind: 'load', value: { a: false, b: true, shared: null } }],
  );
});
