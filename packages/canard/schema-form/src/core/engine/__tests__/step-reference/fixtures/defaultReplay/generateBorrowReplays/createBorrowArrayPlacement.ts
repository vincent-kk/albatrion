import type { ReplayOperation } from '../types';
import type { BorrowAction, BorrowChoice, BorrowPart } from './composition';
import { createBorrowArrayActions } from './createBorrowArrayActions';
import { readBorrowArrayIndex } from './createBorrowArrayPlacement/readBorrowArrayIndex';
import { rebaseBorrowArrayPath } from './createBorrowArrayPlacement/rebaseBorrowArrayPath';

/**
 * Compose a homogeneous array and track the feature item through edits and reloads.
 * @param path - Array address
 * @param child - Feature drawn at the first item address
 * @param pick - Stream for length and boundary-aware edits
 * @returns The schema, initial array and operations on its current membership
 */
export function createBorrowArrayPlacement(path: string, child: BorrowPart, pick: BorrowChoice): BorrowPart {
  const length = pick(5);
  const supply = () => structuredClone(child.value);
  const array = createBorrowArrayActions(path, length, supply, pick);
  const visited = new Set<number>();
  let index: number | undefined;
  const resetState = () => { array.reset(); index = length ? 0 : undefined; child.resetState?.(); };
  resetState();
  if (index !== undefined) visited.add(index);
  const wrap = (edit: BorrowAction): BorrowAction => () => {
    const lengthBeforeEdit = array.length;
    const operations = edit();
    for (const operation of operations) {
      if ((index === undefined && (operation.kind === 'insert' || operation.kind === 'push')) ||
          (operation.kind === 'update' && operation.index === index)) child.resetState?.();
      index = readBorrowArrayIndex(index, lengthBeforeEdit, operation);
      if (index !== undefined) visited.add(index);
    }
    return operations;
  };
  const install = wrap(() => [array.install()]);
  return {
    schema: { type: 'array', items: child.schema },
    value: Array.from({ length }, supply),
    features: ['nested containers', ...child.features], drawn: child.drawn,
    placements: [...child.placements ?? [], { location: 'item', features: child.drawn ?? [] }],
    get observePaths() {
      return [...visited].flatMap(index => (child.observePaths ?? []).map(
        observation => rebaseBorrowArrayPath(observation, path, index),
      ));
    },
    actions: [wrap(array.edit), wrap(array.move), wrap(array.clear), ...child.actions.map(action =>
      (exercised?: Set<string>): readonly ReplayOperation[] => {
        const preparation = index === undefined && exercised ? install() : [];
        const active = index;
        if (active === undefined) return preparation;
        return [...preparation, ...action(exercised).map(operation => 'path' in operation
          ? { ...operation, path: rebaseBorrowArrayPath(operation.path, path, active) }
          : operation)];
      },
    )],
    resetState,
  };
}
