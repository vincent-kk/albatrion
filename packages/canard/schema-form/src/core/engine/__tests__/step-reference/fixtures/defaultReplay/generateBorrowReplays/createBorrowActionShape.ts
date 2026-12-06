import type { ReplayScene } from '../types';

/**
 * Build a split container, an edited array, or a record with a validator and node listener.
 * @param shape - Seed remainder from seven through nine
 * @param amount - Seeded positive data value
 * @returns Focal schema, authored source and operations targeting that shape
 */
export function createBorrowActionShape(shape: number, amount: number): ReplayScene {
  switch (shape) {
    case 7:
      return {
        schema: { type: ['object', 'array'], properties: { n: { type: 'number' } }, items: { type: 'number' } },
        value: { n: amount },
        operations: [
          { kind: 'write', path: '/holder', value: [amount, -amount] },
          { kind: 'write', path: '/holder', value: { n: -amount } },
        ],
      };
    case 8:
      return {
        schema: { type: 'array', items: { type: 'object', properties: { n: { type: 'number' } } } },
        value: [{ n: amount }, { n: -amount }, { n: 0 }],
        operations: [
          { kind: 'insert', path: '/holder', index: 0, value: { n: amount + 1 } },
          { kind: 'move', path: '/holder', from: 0, to: 2 },
          { kind: 'remove', path: '/holder', index: 1 },
        ],
      };
    default:
      return {
        schema: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            n: { type: 'number', controls: { active: '../on' } },
          },
          if: { properties: { on: { const: true } } },
          then: { properties: { checked: { type: 'number', default: amount } } },
        },
        value: { on: true, n: amount },
        validator: {
          compile: () => () => null,
          compileGuard: () => (value: unknown) =>
            !!value && typeof value === 'object' && Reflect.get(value, 'on') === true,
        },
        operations: [
          { kind: 'onInactive', path: '/holder/n', value: -amount },
          { kind: 'interaction', path: '/holder/n', touched: true },
          { kind: 'write', path: '/holder/on', value: false },
          { kind: 'write', path: '/holder/on', value: true },
        ],
      };
  }
}
