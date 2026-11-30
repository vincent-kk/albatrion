import { expect, it, vi } from 'vitest';

import { play } from '../../../__tests__/step-reference/play';

vi.mock('../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});

it.each(['items', 'prefixItems'] as const)(
  'binds no fragment control to the %s positions the fragment declares, as the reference does',
  (keyword) => {
    const result = play(
      {
        type: 'object',
        properties: {
          a: { type: 'boolean' },
          b: { type: 'boolean' },
          list: {
            type: 'array',
            allOf: [
              {
                controls: { derived: '"first"', active: '../a' },
                [keyword]:
                  keyword === 'items'
                    ? { type: 'string' }
                    : [{ type: 'string' }],
              },
              {
                controls: { derived: '42', active: '../b' },
                [keyword]:
                  keyword === 'items'
                    ? { type: 'number' }
                    : [{ type: 'number' }],
              },
            ],
          },
        },
      },
      { a: false, b: true, list: [0] },
    );
    expect(result.readings.get('/list/0')?.output).toBe(0);
  },
);
