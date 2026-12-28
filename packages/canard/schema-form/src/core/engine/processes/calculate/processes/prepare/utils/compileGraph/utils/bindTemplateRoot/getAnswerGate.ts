import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { GATE } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';

/**
 * Get the occurrence that holds one answer of the place. It hangs at the root and takes the decision of the place when the
 * template is installed.
 * @param unit - The template; gains the occurrence at the first use.
 * @param question - The index of the question.
 */
export function getAnswerGate(unit: CompileUnit, question: number): number {
  const gates = (unit.answerGates ??= []);
  if (gates[question] === undefined) {
    const { graph } = unit;
    const id = addOccurrence(graph, GATE, graph.pointer[0], $.Root, -1, 0);
    graph.owner[id] = 0;
    gates[question] = id;
    (graph.answers ??= new Map()).set(id, question);
  }
  return gates[question];
}
