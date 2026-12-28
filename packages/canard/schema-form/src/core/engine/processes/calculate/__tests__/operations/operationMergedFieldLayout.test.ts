import { expect, it } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import { compareSelectedFieldHistory } from '../fixtures/compareSelectedFieldHistory';
import { namedAlternatives } from '../fixtures/namedAlternatives';
import { runOnWaveReference } from '../fixtures/runOnWaveReference';
import { itemAlternatives } from './fixtures/itemAlternatives';

it('reads one position across switches between named alternatives and their overlap', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['array', 'string'], items: { type: 'string' } },
      { type: ['array', 'number'], items: { type: 'number' } },
    ),
    [
      { kind: 'load', value: { a: true, b: false, shared: ['7'] } },
      { path: '/b', value: true },
      { path: '/a', value: false },
      { path: '/a', value: true },
    ],
  );
});

it('keeps one same-kind item source across all routes to its position', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['array', 'string'], items: { type: 'string', minLength: 1 } },
      { type: ['array', 'number'], items: { type: 'string', maxLength: 4 } },
    ),
    [
      { kind: 'load', value: { a: true, b: false, shared: ['7'] } },
      { path: '/b', value: true },
      { path: '/a', value: false },
      { path: '/shared/0', value: '8' },
    ],
  );
});

it('selects a nested child from the declarations of both item alternatives', () => {
  compareSelectedFieldHistory(
    itemAlternatives(
      { type: ['array', 'string'], items: { type: ['string', 'number'] } },
      { type: ['array', 'number'], items: { type: 'number' } },
    ),
    [
      { kind: 'load', value: { a: true, b: false, list: [['7']] } },
      { path: '/b', value: true },
    ],
  );
});

it('intersects inferred and explicit types at the same nested field', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['object', 'string'], properties: { x: { enum: ['kept'] } } },
      { type: ['object', 'number'], properties: { x: { type: 'number' } } },
    ),
    [
      { kind: 'load', value: { a: true, b: true, shared: { x: 7 } } },
      { path: '/shared/x', value: 8 },
    ],
  );
});

it('uses null as the placeholder when the selected container types intersect only at null', () => {
  const root = compareSelectedFieldHistory(
    itemAlternatives({ type: ['object', 'null'] }, { type: ['array', 'null'] }),
    [
      { kind: 'load', value: { a: true, b: false, list: [{}] } },
      { path: '', value: { a: false, b: true }, merge: true },
      { path: '/a', value: true },
    ],
    runOnWaveReference,
  );
  expect(root.outputValue).toEqual({ a: true, b: true, list: [undefined] });
  // The object stays the source of the row and is read again once a declaration takes it.
  expect(root.find('/list')?.source).toEqual([{}]);
  expect(root.find('/list/0')?.source).toEqual({});
  expect(root.find('/list/0')?.isMisfit).toBe(true);
});

it('keeps a supplied recursive frontier when a nested item alternative becomes active', () => {
  const branch = itemAlternatives(
    { type: ['string', 'number'] },
    { type: 'number' },
  );
  if (!isPlainObject(branch.properties))
    throw new Error('Expected a branch form');
  compareSelectedFieldHistory(
    {
      type: 'object',
      $defs: {
        tree: {
          ...branch,
          type: ['object', 'null'],
          properties: {
            ...branch.properties,
            next: { $ref: '#/$defs/tree' },
          },
        },
      },
      properties: { tree: { $ref: '#/$defs/tree' } },
    },
    [
      {
        kind: 'load',
        value: {
          tree: {
            a: true,
            b: false,
            list: ['7'],
            next: { a: true, b: false, list: ['8'], next: null },
          },
        },
      },
      { path: '/tree/b', value: true },
    ],
  );
});
