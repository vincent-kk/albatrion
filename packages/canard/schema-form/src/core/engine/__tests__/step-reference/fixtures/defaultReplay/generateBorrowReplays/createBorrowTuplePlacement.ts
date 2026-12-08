import type { BorrowChoice, BorrowPart } from './composition';
import { createBorrowArrayActions } from './createBorrowArrayActions';

/**
 * Draw the feature at each authored tuple position and keep its actions scoped to that slot.
 * @param path - Array address
 * @param draw - Feature or further placement drawn at the slot address
 * @param pick - Stream selecting the arity, opaque tail and edits
 * @returns A tuple with independent per-position and opaque-tail operations
 */
export function createBorrowTuplePlacement(
  path: string, draw: (path: string) => BorrowPart, pick: BorrowChoice,
): BorrowPart {
  const length = 1 + pick(2);
  const parts = Array.from({ length }, (_, index) => draw(path + '/' + index));
  const tailValue = () => pick(11);
  const initial = parts.map(part => part.value).concat(Array.from({ length: pick(5 - length) }, tailValue));
  const array = createBorrowArrayActions(path, initial.length, tailValue, pick, length);
  const resetState = () => { array.reset(); parts.forEach(part => part.resetState?.()); };
  return {
    schema: { type: 'array', prefixItems: parts.map(part => part.schema) },
    value: initial,
    features: ['nested containers', ...parts.flatMap(part => part.features)],
    drawn: parts.flatMap(part => part.drawn ?? []),
    placements: parts.flatMap(part => [...part.placements ?? [], { location: 'item' as const, features: part.drawn ?? [] }]),
    get observePaths() { return parts.flatMap(part => part.observePaths ?? []); },
    actions: [
      array.edit, array.move,
      () => {
        const index = pick(length);
        const part = parts[index];
        part.resetState?.();
        return [{ kind: 'update', path, index, value: structuredClone(part.value) }];
      },
      ...parts.flatMap(part => part.actions),
    ],
    resetState,
  };
}
