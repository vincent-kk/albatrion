import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  FAILURE_SUBJECT_GATE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import type { FieldDraft } from '../../../../../structures/graph/types/compiledGraph';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_EXPRESSION_KEY,
} from '../../../constants/gateCondition';
import { addOccurrence } from './addOccurrence';
import { bindExpression } from './bindExpression';
import { describeGate } from './compileSelectionField/describeGate';
import { getAnswerGate } from './bindTemplateRoot/getAnswerGate';
import { getGateRegistry } from './compileSelectionField/getGateRegistry';
import { readGateNumber } from './compileSelectionField/readGateNumber';
import { readDirectGate } from './readDirectGate';
import { resolveRead } from './resolveRead';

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
  const number = readGateNumber(unit.compilation.gateNumbers, definition);
  getGateRegistry(unit, id).set(number, {
    local: gate,
    chain: describeGate(definition),
  });
  const ancestors: number[] = [];
  for (const required of definition.prerequisites) {
    if (CONDITION_ANSWER_KEY in required.condition) {
      ancestors.push(getAnswerGate(unit, required.condition.answer));
      continue;
    }
    const { climbSteps } = required.host;
    const read = { climbSteps, steps: [] };
    const at = resolveRead(unit, read, id, contextSlot, required);
    if (typeof at === 'string') return at;
    ancestors.push(at);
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
