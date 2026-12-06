import type { BorrowChoice, BorrowFeature, BorrowPart } from './composition';
import { createBorrowActionShape } from './createBorrowActionShape';
import { createBorrowVariantShape } from './createBorrowVariantShape';
import { createBorrowContainers } from './createBorrowContainers';
import { placeBorrowParts } from './placeBorrowParts';

const optionalFeatures = [
  'dormant alternatives', 'sibling formulas', 'inactive and invisible fields',
  'injections', 'split layout', 'validator', 'onInactive', 'virtual group',
] as const satisfies readonly BorrowFeature[];

/**
 * Grow an object tree with seed-selected mechanisms, allowing repeated choices.
 * @param path - Live object address of this composition
 * @param depth - Remaining record levels
 * @param pick - Replay-local bounded sampler
 * @returns A subtree and the actions contributed by its descendants
 */
export function createBorrowShape(path: string, depth: number, pick: BorrowChoice): BorrowPart {
  const entries: [string, BorrowPart][] = [];
  for (let index = 0, count = 1 + pick(3); index < count; index++) {
    const name = ['part', 'cell', 'section', 'branch'][pick(4)] + index;
    const child = path + '/' + name;
    const feature = optionalFeatures[pick(optionalFeatures.length)];
    const part = feature === 'dormant alternatives'
      ? createBorrowVariantShape(child, pick)
      : createBorrowActionShape(feature, child, pick);
    entries.push([name, part]);
  }
  if (depth > 1) entries.push(['nested', createBorrowShape(path + '/nested', depth - 1, pick)]);
  entries.push(['structure', createBorrowContainers(path + '/structure', 1 + pick(2), pick)]);
  return placeBorrowParts(path, entries, depth === 1);
}
