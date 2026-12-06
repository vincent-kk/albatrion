import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Grow bounded objects and homogeneous lists with independently chosen widths.
 * @param depth - Remaining container levels
 * @param pick - Replay-local bounded sampler
 * @returns A matching authored schema and value tree
 */
export function createBorrowContainers(depth: number, pick: BorrowChoice): BorrowPart {
  // MODEL Templates admits homogeneous items and named fields; each datum has one owner.
  if (depth === 0) return { schema: { type: 'number' }, value: pick(23), features: [], actions: [] };
  if (pick(3) === 0) {
    const item = createBorrowContainers(depth - 1, pick);
    return {
      schema: { type: 'array', items: item.schema },
      value: Array.from({ length: 1 + pick(3) }, () => structuredClone(item.value)),
      features: ['nested containers'], actions: [],
    };
  }
  const entries = Array.from({ length: 1 + pick(3) }, (_, index) =>
    ['k' + index + '_' + pick(4), createBorrowContainers(depth - 1, pick)] as const);
  return {
    schema: { type: 'object', properties: Object.fromEntries(entries.map(([key, part]) => [key, part.schema])) },
    value: Object.fromEntries(entries.map(([key, part]) => [key, part.value])),
    features: ['nested containers'], actions: [],
  };
}
