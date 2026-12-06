import type { BorrowChoice, BorrowFeature, BorrowPart } from './composition';
import { createBorrowActionShape } from './createBorrowActionShape';
import { createBorrowVariantShape } from './createBorrowVariantShape';
import { createBorrowContainers } from './createBorrowContainers';

const optionalFeatures: readonly BorrowFeature[] = [
  'dormant alternatives', 'sibling formulas', 'inactive and invisible fields',
  'injections', 'split layout', 'validator', 'onInactive', 'virtual group',
];

/**
 * Grow an object tree and distribute several independently chosen mechanisms in it.
 * @param path - Live object address of this composition
 * @param depth - Remaining record levels in which to place the mechanisms
 * @param pick - Replay-local bounded sampler
 * @param plan - Independently sampled features to distribute, initialized at the root
 * @returns A mounted subtree and the actions contributed by all its descendants
 */
export function createBorrowShape(
  path: string, depth: number, pick: BorrowChoice, plan?: readonly BorrowFeature[],
): BorrowPart {
  const pool = [...optionalFeatures];
  const selected = plan ?? Array.from({ length: 2 + pick(3) }, () => pool.splice(pick(pool.length), 1)[0]);
  const properties: Record<string, BorrowPart['schema']> = {};
  const value: Record<string, unknown> = {};
  const parts: BorrowPart[] = [];
  const names = ['part', 'cell', 'section', 'branch'];
  const append = (name: string, part: BorrowPart) => {
    properties[name] = part.schema;
    value[name] = part.value;
    parts.push(part);
  };
  const onThisLevel = depth === 1 ? selected.length : pick(selected.length + 1);
  for (let i = 0; i < onThisLevel; i++) {
    const name = names[pick(names.length)] + i;
    const child = path + '/' + name;
    append(name, selected[i] === 'dormant alternatives'
      ? createBorrowVariantShape(child, pick)
      : createBorrowActionShape(selected[i], child, pick));
  }
  if (depth > 1) {
    const name = 'nested' + pick(4);
    append(name, createBorrowShape(path + '/' + name, depth - 1, pick, selected.slice(onThisLevel)));
  }
  const name = 'structure' + pick(4);
  append(name, createBorrowContainers(1 + pick(2), pick));
  return {
    schema: { type: 'object', properties }, value,
    features: parts.flatMap((part) => part.features), actions: parts.flatMap((part) => part.actions),
  };
}
