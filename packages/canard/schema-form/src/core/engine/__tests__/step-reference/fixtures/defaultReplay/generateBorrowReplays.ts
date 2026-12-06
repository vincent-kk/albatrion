import type { ReplayScene } from './types';
import { createBorrowShape } from './generateBorrowReplays/createBorrowShape';
import { nextBorrowRandom } from './generateBorrowReplays/nextBorrowRandom';

/**
 * Generate a seeded replay with one focal shape and independent siblings that
 * can be borrowed while the focal shape changes.
 * @param seed - A nonnegative safe integer, selecting the shape by remainder
 * @param size - Maximum initial width of the generated sibling array, at least two
 * @returns A new replay scene whose contents depend only on seed and size
 */
export function generateBorrowReplays(seed: number, size = 8): ReplayScene {
  if (!Number.isSafeInteger(seed) || seed < 0 || !Number.isSafeInteger(size) || size < 2)
    throw new RangeError('Replay generation needs a nonnegative seed and a size of at least two');
  const next = nextBorrowRandom(seed);
  const width = 2 + next() % (size - 1);
  const amount = 1 + next() % 31;
  const shape = createBorrowShape(seed, amount);
  const rows = Array.from({ length: width }, (_, index) => ({ n: amount + index }));
  const position = next() % width;

  return {
    ...shape,
    schema: {
      type: 'object',
      properties: {
        tick: { type: 'number' },
        open: { type: 'boolean' },
        opening: {
          type: 'object',
          properties: { ready: { type: 'number', default: amount }, raw: { type: 'number' } },
        },
        rows: { type: 'array', items: { type: 'object', properties: { n: { type: 'number' } } } },
        holder: shape.schema,
      },
      allOf: [{
        controls: { active: './open === false' },
        properties: { opening: { options: { terminal: true } } },
      }],
    },
    value: { tick: 0, open: false, opening: { raw: amount }, rows, holder: shape.value },
    context: { show: true },
    operations: [
      ...(shape.mount === false ? [{ kind: 'mount' } as const] : []),
      { kind: 'write', path: '/tick', value: amount },
      { kind: 'write', path: '/open', value: true },
      { kind: 'insert', path: '/rows', index: position, value: { n: -amount } },
      { kind: 'write', path: `/rows/${position}/n`, value: amount + width },
      ...(shape.operations ?? []),
      { kind: 'context', value: { show: false } },
      { kind: 'reset', path: '/rows' },
      { kind: 'write', path: '/tick', value: -amount },
    ],
  };
}
