import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Build sibling record intervals large enough to expose incomplete invalidation.
 * @param path - Common parent address of the retained siblings
 * @param pick - Replay-local bounded sampler
 * @returns The siblings and a whole write replacing one field in a selected record
 */
export function createBorrowWideSiblings(path: string, pick: BorrowChoice): BorrowPart {
  // MODEL Templates keeps one occurrence for each named child under each record.
  const siblings = Array.from({ length: 2 + pick(2) }, (_, index) => 'record' + index);
  // Array items multiply retained lane captures; four 64-field items exceed the 4-GiB worker heap.
  const arrayDepth = path.split('/').filter(segment => /^\d+$/.test(segment)).length;
  const width = (arrayDepth === 0 ? 64 : arrayDepth === 1 ? 24 : 12) + pick(3);
  const fields = Array.from({ length: width }, (_, index) => 'n' + index);
  const properties = Object.fromEntries(fields.map((key) => [key, { type: 'number' as const }]));
  const values = Object.fromEntries(fields.map((key, index) => [key, index]));
  return {
    schema: { type: 'object', properties: Object.fromEntries(siblings.map((name) => [name, { type: 'object', properties }])) },
    value: Object.fromEntries(siblings.map((name) => [name, { ...values }])),
    features: ['wide siblings'],
    actions: [() => [{
      kind: 'write', path: path + '/' + siblings[pick(siblings.length)], value: { ...values, [fields[pick(width)]]: -1 },
    }]],
  };
}
