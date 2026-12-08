import type { BorrowChoice, BorrowPart } from './composition';
import { editBorrowArrayMember } from './createBorrowArrayPlacement/editBorrowArrayMember';

/**
 * Place a drawn part in a homogeneous array and keep its live operations attached to the first item.
 * @param path - Array address
 * @param child - Feature drawn at the first item address
 * @param pick - Stream for length and operation selection
 * @returns An array and edits on its live item and outer membership
 */
export function createBorrowArrayPlacement(path: string, child: BorrowPart, pick: BorrowChoice): BorrowPart {
  const length = pick(5);
  // Preserve the stateful item at zero. An empty array can install it and a clear can retire it.
  let size = length;
  const resetState = () => { size = length; child.resetState?.(); };
  const memberEdit = () => {
    const edit = editBorrowArrayMember(path, size, () => structuredClone(child.value), pick);
    size = edit.size;
    if (edit.replacesFeature) child.resetState?.();
    return [edit.operation];
  };
  const move = () => size > 2 ? [{ kind: 'move', path, from: size - 1, to: 1 }] as const : [];
  const clear = () => {
    if (size === 0) return [];
    size = 0;
    return [{ kind: 'clear', path }] as const;
  };
  return {
    schema: { type: 'array', items: child.schema },
    value: Array.from({ length }, () => structuredClone(child.value)),
    features: ['nested containers', ...child.features], drawn: child.drawn,
    placements: [...child.placements ?? [], { location: 'item', features: child.drawn ?? [] }],
    observePaths: child.observePaths,
    actions: [memberEdit, move, clear, ...child.actions.map(action => (exercised?: Set<string>) => {
      if (size > 0) return action(exercised);
      if (!exercised) return [];
      return [...memberEdit(), ...action(exercised)];
    })],
    resetState,
  };
}
