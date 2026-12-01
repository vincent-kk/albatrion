import { it, vi } from 'vitest';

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
