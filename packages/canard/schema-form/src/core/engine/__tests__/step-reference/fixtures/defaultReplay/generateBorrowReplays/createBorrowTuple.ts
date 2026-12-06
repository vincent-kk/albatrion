import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Author a tuple with an opaque tail and a relative flag reading its first extra value.
 * @param path - Address of the tuple's parent
 * @param pick - Replay-local bounded sampler
 * @returns A tuple scene exercising writes to indices without an item template
 */
export function createBorrowTuple(path: string, pick: BorrowChoice): BorrowPart {
  const checks = ['visible', 'readOnly', 'active'] as const;
  const check = checks[pick(checks.length)];
  const tuple = path + '/tuple';
  const values = pick(2) ? ['prefix', 'stop'] : ['prefix', 'stop', 'go'];
  // MODEL Templates permits a prefix without a tail declaration; formOutputReaders.test.ts reads array positions from output.
  return {
    schema: { type: 'object', properties: {
      tuple: { type: 'array', prefixItems: [{ type: 'string' }] },
      witness: { type: 'string', controls: { [check]: '../tuple/1 === "go"' } },
    } },
    value: { tuple: values, witness: 'label' },
    features: ['tuple extra items', 'indexed conditions'],
    observePaths: [path + '/witness'],
    actions: [() => [
      { kind: 'reset', path: tuple },
      { kind: 'update', path: tuple, index: 1, value: 'go' },
      { kind: 'remove', path: tuple, index: 1 },
      { kind: 'insert', path: tuple, index: 1, value: 'go' },
      { kind: 'insert', path: tuple, index: 2, value: 'stop' },
      { kind: 'move', path: tuple, from: 2, to: 1 },
      { kind: 'update', path: tuple, index: 1, value: 'go' },
    ]],
  };
}
