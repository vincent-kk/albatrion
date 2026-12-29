import { expect, it } from 'vitest';

import { REPEAT_LIMIT } from '../../../constants/repeatLimit';
import { createPieceCounter } from '../createPieceCounter';

const countTo = (count: number) => Array.from({ length: count }, (_, at) => at);

it('counts no declaration that comes once, however many there are', () => {
  const countPiece = createPieceCounter();
  const giveAll = () => {
    for (const at of countTo(REPEAT_LIMIT + 2)) countPiece(1, `#/${at}`);
  };
  expect(giveAll).not.toThrow();
});

it('counts no declaration again that another declaration of a field leads to', () => {
  const countPiece = createPieceCounter();
  const giveAll = () => {
    for (const at of countTo(REPEAT_LIMIT + 2)) countPiece(at, '#/a');
  };
  expect(giveAll).not.toThrow();
});

it('adds up all repetitions, and names what the last owner leads to in the most ways', () => {
  const countPiece = createPieceCounter();
  // The first arrival is no repetition, neither for the first owner nor for the second.
  for (const _ of countTo(REPEAT_LIMIT - 1)) countPiece(1, '#/a');
  for (const address of ['#/a', '#/b', '#/b', '#/b'])
    countPiece(2, address);
  expect(() => countPiece(2, '#/a')).toThrow(
    expect.objectContaining({
      code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
      message: expect.stringMatching(
        /at #\/b: .* in 3 ways, .* 30001 declarations where 30000 are allowed\. Refer to/,
      ),
      details: {
        schemaPath: '#/b',
        phase: 'compile',
        count: 30_001,
        limit: 30_000,
      },
    }),
  );
});
