import { expect, it } from 'vitest';

import { takeTableShare } from './fixtures/takeTableShare';

const ITEMS = Array.from({ length: 30 }, (_, index) => index);

it.each([1, 2, 7, 12, 40])('gives every item to one of %i shares', (count) => {
  const shares = Array.from({ length: count }, (_, index) =>
    takeTableShare(ITEMS, `${index + 1}/${count}`),
  );
  expect(shares.flat().sort((a, b) => a - b)).toEqual(ITEMS);
  const sizes = shares.map(({ length }) => length);
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
});

it.each(['', '0/3', '4/3', '1/0', '2', '1/3 '])(
  'refuses the share "%s"',
  (share) => {
    expect(() => takeTableShare(ITEMS, share)).toThrow(
      'SCHEMA_FORM_TABLE_SHARE',
    );
  },
);
