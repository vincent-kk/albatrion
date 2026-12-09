// Frozen from 5d8267fd8 for the independent Solve oracle.
import { getItemEntries } from '../../../../../../../blueprint/index';
import type {
  BlueprintChildEntry,
  BlueprintNode,
} from '../../../../../../../blueprint/index';

/**
 * Bind every fixed position and every installed repeated position.
 * @param template - Array blueprint containing item folds
 * @param length - Installed length before adding fixed, unfilled places
 * @returns Bindings in ascending array position and authored fold order
 */
export const readArrayBindings = (
  template: BlueprintNode,
  length: number,
): readonly {
  readonly position: number;
  readonly entries: readonly BlueprintChildEntry[];
}[] =>
  Array.from(
    { length: Math.max(length, template.prefixItems?.length ?? 0) },
    (_, position) => ({
      position,
      entries: getItemEntries(template, position),
    }),
  );
