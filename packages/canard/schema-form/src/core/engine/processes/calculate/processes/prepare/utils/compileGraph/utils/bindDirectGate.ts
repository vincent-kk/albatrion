import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  FAILURE_SUBJECT_GATE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../types/compileUnit';
import type { FieldDraft } from '../../../../../structures/graph/types/compiledGraph';
import { REFUSAL_GATE } from '../../../constants/compileRefusal';
import { CONDITION_EXPRESSION_KEY } from '../../../constants/gateCondition';
import { addOccurrence } from './addOccurrence';
import { bindExpression } from './bindExpression';
import { gateIdentity } from './compileSelectionField/gateIdentity';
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
  (unit.boundGateIds ??= new Map()).set(
    gateIdentity(definition, graph.slot[id], -1),
    gate,
  );
  const prerequisites = definition.prerequisites.map(({ host }) =>
    resolveRead(
      unit,
      { climbSteps: host.climbSteps, steps: [] },
      id,
      contextSlot,
      true,
    ),
  );
  const ancestors = prerequisites.filter(
    (at): at is number => typeof at === 'number',
  );
  if (ancestors.length !== prerequisites.length) return REFUSAL_GATE;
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
