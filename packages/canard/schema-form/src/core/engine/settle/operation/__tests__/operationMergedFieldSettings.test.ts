import { it } from 'vitest';

import { compareSelectedFieldHistory } from '../../__tests__/fixtures/compareSelectedFieldHistory';
import { namedAlternatives } from '../../__tests__/fixtures/namedAlternatives';

it('keeps the selected formula when the other alternative has no formula key', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['string', 'number'], controls: { derived: '../seed' } },
      { type: ['string', 'boolean'] },
    ),
    [
      { kind: 'load', value: { a: true, b: false, seed: 42, shared: '7' } },
      { path: '/b', value: true },
      { path: '/seed', value: 43 },
    ],
  );
});

it('keeps an empty string when one selected alternative sets omitEmpty to false', () => {
  compareSelectedFieldHistory(
    namedAlternatives(
      { type: ['string', 'number'], options: { omitEmpty: false } },
      { type: ['string', 'boolean'] },
    ),
    [{ kind: 'load', value: { a: true, b: true, shared: '' } }],
  );
});

it.each([{ inactiveValue: 'LEFT' }, { unsetOnInactive: true }])(
  'applies the departure setting %j from the alternative that contains it',
  (controls) => {
    compareSelectedFieldHistory(
      namedAlternatives(
        { type: ['string', 'number'], controls },
        { type: ['string', 'boolean'] },
      ),
      [
        { kind: 'load', value: { a: true, b: true, shared: '7' } },
        { path: '', value: { a: false, b: false }, merge: true },
        { path: '/a', value: true },
      ],
    );
  },
);
