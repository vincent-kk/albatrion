import { expect, it } from 'vitest';

import type { AnalysisContext } from '../../types/analysis';
import type { SlotEntry } from '../types/slot';
import { sealSlot } from '../utils/declarations/sealSlot';

/**
 * Seal an address whose declarations lie inside each other as pieces, as singleton `oneOf` branches do.
 * @param depth - How many pieces lie inside each other.
 * @returns How often the ways of a declaration are read, and the owners of the innermost one.
 */
function countReads(depth: number) {
  let reads = 0;
  const entries: SlotEntry[] = [];
  for (let id = 0; id <= depth; id++) {
    const from = entries.at(-1);
    const ways = [{ from, holder: undefined, isTarget: false, gates: from ? [{}] : [] }];
    entries.push({
      declaration: { id, schema: {}, schemaPath: `#/${id}`, gates: [], order: [] },
      fragment: { gates: [], order: [] },
      get ways() {
        reads++;
        return ways;
      },
    } as unknown as SlotEntry);
  }
  const context = { gateWays: new Map(), capabilities: { isBranchless: false } } as unknown as AnalysisContext;
  sealSlot(context, { entries } as unknown as Parameters<typeof sealSlot>[1]);
  return { reads, owners: context.declarationOwners!.get(depth) };
}

it('asks each declaration of an address once what leads to it, however deep the pieces lie', () => {
  const [few, more, many] = [16, 32, 64].map(countReads);
  expect(more.reads / few.reads).toBeLessThan(2.1);
  expect(many.reads / more.reads).toBeLessThan(2.1);
  expect([few, more, many].map(({ owners }) => owners)).toEqual([[0], [0], [0]]);
});
