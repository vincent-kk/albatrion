import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  FAILURE_SUBJECT_GATE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import type { FieldDraft } from '../../../../../structures/graph/types/compiledGraph';
import { REFUSAL_DEPENDENCY } from '../../../constants/compileRefusal';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_EXPRESSION_KEY,
} from '../../../constants/gateCondition';
import { addOccurrence } from './addOccurrence';
import { bindExpression } from './bindExpression';
import { getAnswerGate } from './bindTemplateRoot/getAnswerGate';
import { readAnswer } from './bindTemplateRoot/readAnswer';
import { getGateRegistry } from './compileSelectionField/getGateRegistry';
import { nameGate } from './compileSelectionField/nameGate';
import { resolveGateHost } from './compileSelectionField/resolveGateHost';
import { readDirectGate } from './readDirectGate';

/**
 * Bind a field's own decision to its resolved reads.
 * @param unit - The field's graph and read resolution scope.
 * @param draft - The field's sole declaration and shape.
 * @param id - The field occurrence.
 * @param contextSlot - The occurrence that holds the context.
 * @returns The first read refusal, if any.
 */
export function bindDirectGate(
  unit: CompileUnit,
  draft: FieldDraft,
  id: number,
  contextSlot: number,
): string | undefined {
  const { graph } = unit;
  const contribution = draft.selections[0];
  const definition = readDirectGate(contribution);
  if (!definition || !(CONDITION_EXPRESSION_KEY in definition.condition)) return undefined;
  const expression = definition.condition.expression;
  const gate = addOccurrence(graph, GATE, graph.pointer[id], $.Root, -1, 0);
  graph.owner[gate] = id;
  graph.ownGate[id] = gate;
  graph.gated[gate].push(id);
  getGateRegistry(unit, id).set(nameGate(definition), gate);
  const ancestors: number[] = [];
  for (const required of definition.prerequisites) {
    if (CONDITION_ANSWER_KEY in required.condition) {
      const { answer, isImplied } = required.condition;
      ancestors.push(
        isImplied ? readAnswer(unit, answer) : getAnswerGate(unit, answer),
      );
      continue;
    }
    const host = resolveGateHost(graph, id, required.host.climbSteps);
    if (host < 0 || graph.ownGate[host] < 0) return REFUSAL_DEPENDENCY;
    ancestors.push(graph.ownGate[host]);
  }
  if (ancestors.length) graph.gatePrerequisites!.set(gate, ancestors);
  return bindExpression(
    unit,
    gate,
    { field: id, subject: FAILURE_SUBJECT_GATE, expression },
    CONTROL_KEY.active,
    contextSlot,
    ancestors,
  );
}
