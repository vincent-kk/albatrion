import { ESCAPED_CONTEXT_SEGMENT } from '@/schema-form/constants/pointerEscape';

import { K_ARRAY } from '../../../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  OBJECT,
} from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../../../structures/graph/types/graph';
import { readAddressStep } from './readAddressStep';

/** Where a descent stops because the rest of the path is not a field of its graph. */
interface DescentRest {
  /** The first occurrence of the address it stops at. */
  readonly at: number;
  /** The steps from there. */
  readonly rest: readonly (string | number)[];
}

/** What a path leads to, as far as the declarations tell. */
export type Descent =
  /** A field, by its first occurrence. */
  | { readonly kind: 'field'; readonly at: number }
  /** The type that shows at an address takes the next step, or a row or a region that is not there yet has the field. */
  | ({ readonly kind: 'open' } & DescentRest)
  /** No type of an address offers the next step, so it can only be a part of the value there. */
  | ({ readonly kind: 'key' } & DescentRest)
  /** The whole context of the form. */
  | { readonly kind: 'context' };

/**
 * Follow the steps of a path down through the declarations of one graph. A step is fixed only where one type of an address
 * alone can take it: which type shows is known when the form runs, and never follows from the order of the declarations.
 * @param graph - The graph; its layout is complete.
 * @param isForm - Whether it is the graph of the form itself. The operator `@` means the context right below its root alone.
 * @param start - Where the descent begins.
 * @param steps - Names and positions.
 */
export function descendLayouts(
  graph: Graph,
  isForm: boolean,
  start: number,
  steps: readonly (string | number)[],
): Descent {
  let at = start;
  for (const [index, step] of steps.entries()) {
    if (isForm && at === 0 && step === ESCAPED_CONTEXT_SEGMENT)
      return { kind: 'context' };
    const layouts = [
      ...(graph.twinsBefore[at] ?? []),
      at,
      ...(graph.twinsAfter[at] ?? []),
    ];
    const [child] = layouts.flatMap(
      (layout) => graph.childByKey[layout]?.get(String(step))?.[0] ?? [],
    );
    // A field that is an object or a list by its value stands as one of them here, and accepts both.
    const hasList = layouts.some(
      (layout) =>
        graph.kind[layout] === ARRAY ||
        (graph.kind[layout] === OBJECT && (graph.accept[layout] & K_ARRAY) !== 0),
    );
    const isOpen =
      layouts.some((layout) => graph.propertyRegions?.has(layout)) ||
      (hasList &&
        (child === undefined || typeof readAddressStep(step) === 'number'));
    if (isOpen || child === undefined)
      return {
        kind: isOpen ? 'open' : 'key',
        at: graph.slot[at],
        rest: steps.slice(index),
      };
    at = child;
  }
  return { kind: 'field', at };
}
