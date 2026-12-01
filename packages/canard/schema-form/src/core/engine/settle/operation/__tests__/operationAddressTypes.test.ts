import { it } from 'vitest';

import type { Schema } from '../../../__tests__/step-reference/types';
import { compareSelectedFieldHistory } from '../../__tests__/fixtures/compareSelectedFieldHistory';
import { namedAlternatives } from '../../__tests__/fixtures/namedAlternatives';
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
    compareSelectedFieldHistory(namedAlternatives(left, right), [
      {
        kind: 'load',
        value: { [objectFlag]: true, [arrayFlag]: false, shared: { x: 1 } },
      },
      { path: '/' + arrayFlag, value: true },
      { path: '/' + objectFlag, value: false },
      { kind: 'push', path: '/shared', value: 2 },
      { path: '/' + objectFlag, value: true },
    ]);
  },
);

it.each(orders)(
  'uses the static address kind in an item conflict ($order)',
  ({ left, right }) => {
    compareSelectedFieldHistory(itemAlternatives(left, right), [
      { kind: 'load', value: { a: true, b: true, list: [{ x: 1 }] } },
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
