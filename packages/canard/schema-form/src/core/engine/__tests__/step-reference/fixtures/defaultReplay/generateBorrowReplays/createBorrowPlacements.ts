import type { BorrowChoice, BorrowPart } from './composition';
import { createBorrowActionShape } from './createBorrowActionShape';
import { createBorrowVariantShape } from './createBorrowVariantShape';
import { placeBorrowParts } from './placeBorrowParts';

/**
 * Build optional item and alternative placements, including a variant nested inside another.
 * @param path - Live address of the enclosing record
 * @param pick - Replay-local bounded sampler
 * @returns Unique record entries with schema-placement evidence
 */
export function createBorrowPlacements(path: string, pick: BorrowChoice): readonly (readonly [string, BorrowPart])[] {
  const feature = ['injections', 'onInactive', 'sibling formulas', 'validator', 'virtual group'][pick(5)] as
    'injections' | 'onInactive' | 'sibling formulas' | 'validator' | 'virtual group';
  if (pick(2) === 0) return [['route', createBorrowVariantShape(
    path + '/route', pick, createBorrowVariantShape(path + '/route/box', pick, createBorrowActionShape(feature, path + '/route/box/box', pick)),
  )]];

  // MODEL Templates binds the same item declaration at each occurrence; verbs leave edited index 0 attached.
  const itemPath = path + '/collection/0';
  const arrayPath = itemPath + '/items';
  const value = [pick(11), 1 + pick(11)];
  const contents: BorrowPart = {
    schema: { type: 'array', items: { type: 'number' } }, value, features: ['nested containers'],
    actions: [() => [
      { kind: 'insert', path: arrayPath, index: 2, value: 1 + pick(11) },
      { kind: 'move', path: arrayPath, from: 2, to: 1 },
      { kind: 'remove', path: arrayPath, index: 2 },
    ]],
  };
  const item = placeBorrowParts(itemPath, [['feature', createBorrowActionShape(feature, itemPath + '/feature', pick)], ['items', contents]]);
  return [['collection', {
    schema: { type: 'array', items: item.schema },
    value: [item.value], features: ['nested containers', ...item.features],
    observePaths: item.observePaths,
    placements: [{ location: 'item', features: item.features }],
    actions: item.actions,
  }]];
}
