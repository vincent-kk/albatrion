import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { CELL } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import { REFUSAL_RECURSIVE_REFERENCE } from '../../../../../constants/compileRefusal';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { addOccurrence } from '../../addOccurrence';
import { meetsRecursion } from './meetsRecursion';

/**
 * Resolve a read address from its first position step to the position cell that stands for it: one per address in the
 * graph of the list, shared by its readers.
 * @param reader - The unit of the expression.
 * @param owner - The unit holding the list; its graph gains the cell and its `cells` index the address.
 * @param array - The list's occurrence in that graph.
 * @param steps - The steps from the list on.
 * @returns The cell occurrence, or the refusal name `ref` where the read meets a recursion.
 */
export function resolvePosition(
  reader: CompileUnit,
  owner: CompileUnit,
  array: number,
  steps: readonly (string | number)[],
): number | string {
  const path = steps.map(readStep);
  if (
    !owner.graph.propertyRegions?.has(array) &&
    meetsRecursion(reader, owner.graph, array, path)
  )
    return REFUSAL_RECURSIVE_REFERENCE;
  const key = `${array}${JSON.stringify(path)}`;
  const known = owner.cells.get(key);
  if (known !== undefined) return known;
  const cell = addOccurrence(
    owner.graph,
    CELL,
    `${owner.graph.pointer[array]}${JSON.stringify(path)}`,
    $.Root,
    -1,
    0,
  );
  owner.graph.position[cell] = { array, path };
  owner.cells.set(key, cell);
  return cell;
}
/** Read a canonical position as a number, any other step as a name. */
function readStep(step: string | number): string | number {
  return /^(0|[1-9]\d*)$/.test(String(step)) &&
    Number.isSafeInteger(Number(step))
    ? Number(step)
    : String(step);
}
