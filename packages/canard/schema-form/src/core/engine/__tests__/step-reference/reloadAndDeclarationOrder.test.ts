import { expect, it } from 'vitest';

import { runClaimForm } from './claims/runClaimForm';

it('observes empty fills, converted sources and each text-order mechanism', () => {
  const forms = [29, 180, 181, 182, 183, 202, 300, 301].map((seed) =>
    runClaimForm(seed),
  );
  const fresh = new Set(
    forms.flatMap((form) => form.fresh.flatMap(({ causes }) => causes)),
  );
  expect(fresh).toEqual(
    new Set([
      'live empty derived',
      'live empty injectTo',
      'projection fed by a fill',
      'marked empty default',
      'live empty default',
      'stored union source not carried by the load',
    ]),
  );
  const order = new Set(
    forms.flatMap((form) => form.order.flatMap(({ causes }) => causes)),
  );
  expect(order).toEqual(
    new Set([
      'overlapping writes',
      'loop sweep',
      'conflicting gates',
      'default selection',
    ]),
  );
});

it('counts a converted union source only when restoring it repairs the output', () => {
  const { fresh } = runClaimForm(181);
  expect(fresh).toEqual(
    [0, 1].map((operation) => ({
      operation,
      path: '/unionValue',
      original: 182,
      replayed: '182',
      causes: ['stored union source not carried by the load'],
    })),
  );
});
