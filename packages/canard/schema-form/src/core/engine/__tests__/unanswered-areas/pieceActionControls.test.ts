import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };
const isOn = { active: '/s === 1' };

/** Open an object field whose piece states the given controls, with and without children of its own. */
const openWithPiece = (piece: Record<string, unknown>) =>
  playForm({
    name: 'action on a piece',
    schema: {
      type: 'object',
      properties: {
        s: number,
        f: { type: 'object', properties: { x: number }, allOf: [piece] },
      },
    },
    initial: { s: 0, f: { x: 1 } },
    steps: [],
  });

it.each([
  { key: 'resetInteraction', value: true },
  { key: 'resetInteraction', value: '../s === 1' },
  { key: 'unsetValue', value: true },
  { key: 'unsetValue', value: '../s === 1' },
])('refuses $key: $value on a piece by its name', ({ key, value }) => {
  const properties = { x: number };
  expect(openWithPiece({ controls: { [key]: value } })).toBe('controls.' + key);
  expect(openWithPiece({ properties, controls: { [key]: value } })).toBe(
    'controls.' + key,
  );
  expect(
    openWithPiece({ properties, controls: { ...isOn, [key]: value } }),
  ).toBe('controls.' + key);
});

it('opens a piece whose action control is undefined, which counts as omitted', () => {
  for (const key of ['resetInteraction', 'unsetValue'])
    expect(openWithPiece({ controls: { [key]: undefined } })).toHaveLength(1);
});
