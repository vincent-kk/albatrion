import { it, vi } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import * as layout from '../../solve/utils/graph/settleLayout';
import { compareSelectedFieldHistory } from './fixtures/compareSelectedFieldHistory';
import { itemAlternatives } from './fixtures/itemAlternatives';
import { namedAlternatives } from './fixtures/namedAlternatives';

it('finishes discovery when two named alternatives admit conflicting item kinds', () => {
  const settle = layout.settleLayout;
  let passes = 0;
  const guard = vi
    .spyOn(layout, 'settleLayout')
    .mockImplementation((...args) => {
      if (++passes > 200) throw Error('Discovery repeated over 200 layouts');
      return settle(...args);
    });
  try {
    compareSelectedFieldHistory(
      namedAlternatives(
        {
          type: ['array', 'string'],
          allOf: [
            { controls: { active: 'true' }, items: { type: 'string' } },
            { controls: { active: 'false' }, items: { type: 'number' } },
          ],
        },
        {
          type: ['array', 'number'],
          allOf: [
            { controls: { active: 'false' }, items: { type: 'string' } },
            { controls: { active: 'true' }, items: { type: 'number' } },
          ],
        },
      ),
      [{ kind: 'load', value: { a: true, b: true, shared: ['7'] } }],
    );
  } finally {
    guard.mockRestore();
  }
});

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

it('takes a nested type only from the route that supplies a type keyword', () => {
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
  compareSelectedFieldHistory(
    itemAlternatives({ type: ['object', 'null'] }, { type: ['array', 'null'] }),
    [
      { kind: 'load', value: { a: true, b: false, list: [{}] } },
      { path: '', value: { a: false, b: true }, merge: true },
      { path: '/a', value: true },
    ],
  );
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
            next: { a: true, b: false, list: ['8'] },
          },
        },
      },
      { path: '/tree/b', value: true },
    ],
  );
});
