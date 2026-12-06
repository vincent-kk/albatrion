import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Compose a discriminated branch whose alternatives declare the same pointer with different types.
 * @param path - Live record address of the variant
 * @param pick - Replay-local bounded sampler
 * @returns Exclusive alternatives and typed operations on the selected address
 */
export function createBorrowVariantShape(path: string, pick: BorrowChoice): BorrowPart {
  const tag = ['kind', 'mode', 'route'][pick(3)];
  const target = ['data', 'cell', 'payload'][pick(3)];
  const number = { properties: { [tag]: { const: 'n' }, [target]: { type: 'number' as const } } };
  const string = { properties: { [tag]: { const: 's' }, [target]: { type: 'string' as const } } };
  const start = pick(2) === 0 ? 'n' : 's';
  return {
    // MODEL Selection and facets chooses exactly one discriminated oneOf entry.
    schema: {
      type: 'object', controls: { discriminator: tag },
      properties: { [tag]: { type: 'string' } },
      oneOf: pick(2) ? [number, string] : [string, number],
    },
    value: { [tag]: start, [target]: start === 'n' ? 1 + pick(19) : 'initial' },
    features: ['dormant alternatives', 'alternative pointer types'],
    actions: [() => {
      const next = pick(2) === 0 ? 'n' : 's';
      return [
        { kind: 'write', path: path + '/' + tag, value: next },
        { kind: 'write', path: path + '/' + target, value: next === 'n' ? 20 + pick(19) : 'text' + pick(19) },
      ];
    }],
  };
}
