import type { ReplayScene } from '../types';

/**
 * Build a nested variant, terminal transition, injection, or explicit loading scene.
 * @param shape - Seed remainder from three through six
 * @param amount - Seeded positive data value
 * @returns Focal schema, authored source and operations targeting that shape
 */
export function createBorrowVariantShape(shape: number, amount: number): ReplayScene {
  switch (shape) {
    case 3:
      return {
        schema: {
          type: 'object',
          controls: { discriminator: 'kind' },
          properties: { kind: { type: 'string' } },
          oneOf: [
            { properties: { kind: { const: 'plain' }, n: { type: 'number' } } },
            { properties: {
              kind: { const: 'nested' },
              inner: {
                type: 'object',
                controls: { discriminator: 'kind' },
                properties: { kind: { type: 'string' } },
                oneOf: [
                  { properties: { kind: { const: 'a' }, a: { type: 'number', default: amount } } },
                  { properties: { kind: { const: 'b' }, b: { type: 'number', default: -amount } } },
                ],
              },
            } },
          ],
        },
        value: { kind: 'plain', n: amount, inner: { kind: 'a' } },
        operations: [
          { kind: 'write', path: '/holder/kind', value: 'nested' },
          { kind: 'write', path: '/holder/inner/kind', value: 'b' },
          { kind: 'write', path: '/holder/kind', value: 'plain' },
        ],
      };
    case 4:
      return {
        schema: {
          type: 'object',
          properties: {
            closed: { type: 'boolean' },
            raw: { type: 'object', options: { terminal: true } },
            box: { type: 'object', properties: { n: { type: 'number' } } },
          },
          allOf: [{
            controls: { active: './closed' },
            properties: { box: { options: { terminal: true } } },
          }],
        },
        value: { closed: false, box: { n: amount }, raw: { n: amount } },
        operations: [
          { kind: 'write', path: '/holder/closed', value: true },
          { kind: 'write', path: '/holder/raw', value: { n: amount } },
          { kind: 'write', path: '/holder/closed', value: false },
        ],
      };
    case 5:
      return {
        schema: {
          type: 'object',
          properties: {
            source: {
              type: 'number',
              controls: { injectTo: (value: unknown) => ({ '../target': String(value) }) },
            },
            target: { type: 'string' },
          },
        },
        value: { source: amount },
        operations: [{ kind: 'write', path: '/holder/source', value: -amount }],
      };
    default:
      return {
        schema: { type: 'number' },
        value: amount,
        mount: false,
        operations: [
          { kind: 'load', value: { open: false, opening: { raw: -amount }, holder: -amount } },
          { kind: 'write', path: '/open', value: true },
        ],
      };
  }
}
