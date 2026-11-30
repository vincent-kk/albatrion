import { it, vi } from 'vitest';

import { play } from '../../../__tests__/step-reference/play';

vi.mock('../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});

it('reads the types of a branch-only discriminator key from the selected branch alone, as the reference does', () => {
  play(
    {
      type: 'object',
      controls: { discriminator: 'kind' },
      oneOf: [
        {
          properties: {
            kind: { type: 'string', const: 'a' },
            a: { type: 'string', default: 'A' },
          },
        },
        {
          properties: {
            kind: { type: 'string', const: 'b' },
            b: { type: 'string', default: 'B' },
          },
        },
      ],
    },
    { kind: 'a' },
    { path: '/kind', value: 'b' },
    { path: '/kind', value: '?' },
    { path: '/kind', value: 'a' },
  );
});
