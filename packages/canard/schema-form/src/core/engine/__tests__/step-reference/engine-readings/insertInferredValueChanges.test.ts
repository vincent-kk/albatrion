import { expect, it } from 'vitest';

import { insertInferredValueChanges } from './fixtures/strategy/insertInferredValueChanges';

it('appends an inferred change when the same node remains at the path', () => {
  const node = {};
  const callbacks = ['', '/last', '/last'];
  const before = new Map([
    ['', { node: {} }],
    ['/live', { node }],
    ['/last', { node: {} }],
  ]);
  const after = new Map(before);

  insertInferredValueChanges(callbacks, new Set(['/live']), before, after);

  expect(callbacks).toEqual(['', '/last', '/last', '/live']);
});

it('inserts inferred changes for removed or replaced nodes at their earlier positions', () => {
  const callbacks = ['', '/middle', '/last'];
  const before = new Map([
    ['', { node: {} }],
    ['/removed', { node: {} }],
    ['/middle', { node: {} }],
    ['/replaced', { node: {} }],
    ['/last', { node: {} }],
  ]);
  const after = new Map(before);
  after.delete('/removed');
  after.set('/replaced', { node: {} });

  insertInferredValueChanges(
    callbacks,
    new Set(['/replaced', '/removed']),
    before,
    after,
  );

  expect(callbacks).toEqual(['', '/removed', '/middle', '/replaced', '/last']);
});
