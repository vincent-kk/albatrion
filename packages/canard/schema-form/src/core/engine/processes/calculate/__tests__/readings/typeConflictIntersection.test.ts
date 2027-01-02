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

it('flags a conflict when the intersection of all selected type contributions is empty although every pair overlaps, as the reference does', () => {
  const result = play(
    {
      type: 'object',
      properties: { on: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './on' },
          properties: { v: { type: ['string', 'number'] } },
        },
        {
          controls: { active: './on' },
          properties: { v: { type: ['string', 'boolean'] } },
        },
        {
          controls: { active: './on' },
          properties: { v: { type: ['number', 'boolean'] } },
        },
      ],
    },
    { on: false, v: 0 },
    { path: '/on', value: true },
  );
  expect(result.readings.get('/v')?.hasTypeConflict).toBe(true);
});
