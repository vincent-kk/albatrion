import type { ReplayScene } from '../types';
import { createBorrowActionShape } from './createBorrowActionShape';
import { createBorrowVariantShape } from './createBorrowVariantShape';

/**
 * Materialize the focal shape for a generated replay.
 * @param seed - Nonnegative integer whose remainder selects one of ten shapes
 * @param amount - Seeded positive data value
 * @returns Schema and data to mount under /holder, with root-relative operations
 */
export function createBorrowShape(seed: number, amount: number): ReplayScene {
  switch (seed % 10) {
    case 0:
      return {
        schema: {
          type: 'object',
          properties: { x: { type: 'string' }, a: { type: 'number' }, b: { type: 'string' } },
          options: { virtual: { x: { fields: ['a', 'b'] } } },
        },
        value: { x: String(amount), a: amount, b: 'b' },
        operations: [{ kind: 'write', path: '/holder/a', value: -amount }],
      };
    case 1:
      return {
        schema: {
          type: 'object',
          controls: { discriminator: 'mode' },
          properties: { mode: { type: 'string' } },
          oneOf: [
            { properties: { mode: { const: 'n' }, data: { type: 'number' } } },
            { properties: { mode: { const: 's' }, data: { type: 'string', default: 's' } } },
          ],
        },
        value: { mode: 'n', data: amount },
        operations: [
          { kind: 'write', path: '/holder/mode', value: 's' },
          { kind: 'write', path: '/holder/data', value: String(amount) },
          { kind: 'write', path: '/holder/mode', value: 'n' },
        ],
      };
    case 2:
      return {
        schema: {
          type: 'object',
          properties: {
            n: { type: 'number' },
            twice: { type: 'number', controls: { derived: '((n) => n * 2)(./n)' } },
            inactive: { type: 'number', controls: { active: '@.show === false' } },
          },
        },
        value: { n: amount, inactive: -amount },
        operations: [{ kind: 'write', path: '/holder/n', value: amount + 1 }],
      };
    case 3:
    case 4:
    case 5:
    case 6:
      return createBorrowVariantShape(seed % 10, amount);
    default:
      return createBorrowActionShape(seed % 10, amount);
  }
}
