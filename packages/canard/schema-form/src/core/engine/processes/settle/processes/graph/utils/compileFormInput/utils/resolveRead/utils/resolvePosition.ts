import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { K_ARRAY, K_OBJECT } from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { ARRAY, CELL, LEAF } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import {
  REFUSAL_POSITION_CONTAINER,
  REFUSAL_POSITION_FEEDS_ITEMS,
} from '../../../../../constants/compileRefusal';
import { addOccurrence } from '../../addOccurrence';

/**
 * Resolve a read address from its first position step to the position cell that stands for it (rule P1a, the class
 * test at compile): (i) the reader's graph is the graph of the array the first position reads, (iii) that graph is
 * the form's own graph, since a cell inside an item template feeds that template's nodes, and (ii) every position
 * selects a template, the names below it are declared once, and the address ends at a scalar leaf. Condition (iv) is
 * the compiled scope itself: a gate, a terminal option and `omitTrailingEmpty` are refused on every contribution.
 * The cell is created once per address and shared by its readers; condition (iii) for the cell's readers is checked
 * by `finalize`, which sees the readers.
 * @param unit - The reader's unit; its graph gains the cell occurrence and its `cells` index the address.
 * @param owner - The unit holding the array the first position reads.
 * @param array - That array's occurrence in `owner`'s graph.
 * @param steps - The read's descent steps.
 * @param from - The index of the first position step in `steps`.
 * @returns The cell occurrence, or the refusal name: `position-reader-inside` (i), `position-feeds-items` (iii) or
 *   `position-container` (ii).
 */
export function resolvePosition(
  unit: CompileUnit,
  owner: CompileUnit,
  array: number,
  steps: readonly (string | number)[],
  from: number,
): number | string {
  if (owner !== unit) return 'position-reader-inside';
  if (unit.parent !== null) return REFUSAL_POSITION_FEEDS_ITEMS;
  const positions: number[] = [];
  const names: string[][] = [];
  const templates: Graph[] = [];
  let enclosingGraph = unit.graph;
  let at = array;
  for (let stepIndex = from; stepIndex < steps.length; ) {
    const stepKey = readPosition(steps[stepIndex++]);
    const template =
      stepKey >= 0 && enclosingGraph.kind[at] === ARRAY
        ? (enclosingGraph.prefix[at]?.[stepKey] ?? enclosingGraph.template[at])
        : null;
    if (template === null) return REFUSAL_POSITION_CONTAINER;
    const pi: string[] = [];
    at = 0;
    for (; stepIndex < steps.length && template.kind[at] !== ARRAY; stepIndex++) {
      const found = template.childByKey[at]?.get(String(steps[stepIndex]));
      if (found?.length !== 1) return REFUSAL_POSITION_CONTAINER;
      at = found[0];
      pi.push(String(steps[stepIndex]));
    }
    positions.push(stepKey);
    names.push(pi);
    templates.push(template);
    enclosingGraph = template;
  }
  if (enclosingGraph.kind[at] !== LEAF || (enclosingGraph.accept[at] & (K_OBJECT | K_ARRAY)) !== 0)
    return REFUSAL_POSITION_CONTAINER;
  return readCell(unit, array, steps.slice(from), {
    array,
    positions,
    steps: names,
    templates,
  });
}

/** A position step as a number (a canonical index string included), -1 when it is not one. */
function readPosition(step: string | number): number {
  const valueType =
    typeof step === 'number'
      ? step
      : /^(0|[1-9]\d*)$/.test(step)
        ? Number(step)
        : -1;
  return Number.isSafeInteger(valueType) && valueType >= 0 ? valueType : -1;
}

/** The cell of an address in the unit's graph, created on its first read. */
function readCell(
  unit: CompileUnit,
  array: number,
  rest: readonly (string | number)[],
  address: Graph['position'][number],
): number {
  const key = `${array}${JSON.stringify(rest)}`;
  let cell = unit.cells.get(key);
  if (cell !== undefined) return cell;
  cell = addOccurrence(
    unit.graph,
    CELL,
    `${unit.graph.pointer[array]}${JSON.stringify(rest)}`,
    $.Root,
    -1,
    0,
  );
  unit.graph.position[cell] = address;
  unit.cells.set(key, cell);
  return cell;
}
