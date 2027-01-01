import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { GATE } from '../../../../../../../../structures/graph/constants/occurrenceKinds';
import type { GateCoordinate } from '../../../../../../../../structures/graph/types/selection';
import { passesGate } from '../../../../../../../../structures/state/utils/selections/passesGate';
import type { AnswerNeeds } from '../../../../../../types/answerNeeds';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import { addOccurrence } from '../../../addOccurrence';

/**
 * Add an occurrence that is decided from other decisions alone.
 * @param unit - The unit that answers; its graph gains the occurrence.
 * @param field - The list or the recursive property that uses the template.
 * @param needs - The decisions.
 * @param decide - Tells the answer, given what tells whether a decision holds and the values of the decisions as they are.
 */
export function addAnswer(
  { graph, holders }: CompileUnit,
  field: number,
  { consumedOccurrences, places }: AnswerNeeds,
  decide: (
    holds: (gate: GateCoordinate) => boolean,
    facts: readonly unknown[],
  ) => unknown,
): number {
  const occurrence = addOccurrence(
    graph,
    GATE,
    graph.pointer[field],
    $.Root,
    -1,
    0,
  );
  // The finished form renumbers what each occurrence reads, so each has a list of its own.
  const reads = consumedOccurrences.slice();
  graph.owner[occurrence] = field;
  graph.formula[occurrence] = (facts) =>
    decide((gate) => passesGate(facts[places.get(gate)!], gate), facts);
  graph.reads[occurrence] = reads;
  holders.push(reads);
  return occurrence;
}
