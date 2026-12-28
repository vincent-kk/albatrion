import { expect, it, vi } from 'vitest';

import { play } from '../../../../__tests__/step-reference/play';

vi.mock('../../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});

it.each(['items', 'prefixItems'] as const)(
  'applies the control of the %s positions an active fragment declares, as the reference does',
  (keyword) => {
    const result = play(
      {
        type: 'object',
        properties: {
          a: { type: 'boolean' },
          b: { type: 'boolean' },
          seed: { type: 'number' },
          list: {
            type: 'array',
            allOf: [
              {
                controls: { active: '../a' },
                [keyword]:
                  keyword === 'items'
                    ? { type: 'string', controls: { derived: '"first"' } }
                    : [{ type: 'string', controls: { derived: '"first"' } }],
              },
              {
                controls: { active: '../b' },
                [keyword]:
                  keyword === 'items'
                    ? { type: 'number', controls: { derived: '../../seed' } }
                    : [{ type: 'number', controls: { derived: '../../seed' } }],
              },
            ],
          },
        },
      },
      { a: false, b: true, seed: 1, list: [0] },
      { path: '/seed', value: 42 },
    );
    expect(result.readings.get('/list/0')?.output).toBe(42);
  },
);

it('leaves a position outside the fragment declaration and every position under a fragment that is off untouched, as the reference does', () => {
  const schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      seed: { type: 'string' },
      list: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        items: { type: 'string' },
        allOf: [
          {
            controls: { active: '../on' },
            prefixItems: [
              { type: 'string', controls: { derived: '../../seed' } },
            ],
          },
        ],
      },
    },
  };
  const on = play(
    schema,
    { on: true, seed: 'S', list: ['a', 'b'] },
    { path: '/seed', value: 'T' },
  );
  expect(on.readings.get('/list/0')?.output).toBe('T');
  expect(on.readings.get('/list/1')?.output).toBe('b');
  const off = play(
    schema,
    { on: false, seed: 'S', list: ['a', 'b'] },
    { path: '/seed', value: 'T' },
  );
  expect(off.readings.get('/list/0')?.output).toBe('a');
});
