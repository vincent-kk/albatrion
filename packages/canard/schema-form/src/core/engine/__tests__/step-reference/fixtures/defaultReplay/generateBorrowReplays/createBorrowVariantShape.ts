import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Compose discriminated alternatives that declare one pointer with different types.
 * @param path - Live record address of the variant
 * @param pick - Stream selecting tags, names and typed values
 * @returns Exclusive alternatives and choices for switching or editing their active field
 */
export function createBorrowVariantShape(path: string, pick: BorrowChoice): BorrowPart {
  const tag = ['kind', 'mode', 'route'][pick(3)];
  const target = ['data', 'cell', 'payload'][pick(3)];
  const initial = pick(2) === 0;
  let numeric = initial;
  const input = () => numeric ? pick(31) : 'text' + pick(31);
  const value = { [tag]: numeric ? 'n' : 's', [target]: input() };
  const number = { properties: { [tag]: { const: 'n' }, [target]: { type: 'number' as const } } };
  const string = { properties: { [tag]: { const: 's' }, [target]: { type: 'string' as const } } };
  return {
    // MODEL Selection and facets chooses exactly one discriminated oneOf declaration.
    schema: {
      type: 'object', controls: { discriminator: tag }, properties: { [tag]: { type: 'string' } },
      oneOf: pick(2) ? [number, string] : [string, number],
    },
    value, features: ['dormant alternatives', 'alternative pointer types'],
    actions: [
      () => {
        numeric = !numeric;
        return [{ kind: 'write', path, value: { [tag]: numeric ? 'n' : 's', [target]: input() } }];
      },
      () => [{ kind: 'write', path: path + '/' + target, value: input() }],
    ],
    resetState() { numeric = initial; },
  };
}
