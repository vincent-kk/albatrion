import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { GATE } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { REFUSAL_DEPENDENCY } from '../../../../constants/compileRefusal';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';
import { addOccurrence } from '../addOccurrence';
import { getAnswerGate } from '../bindTemplateRoot/getAnswerGate';
import { bindConditionReads } from './bindConditionReads';
import { evaluateCondition } from './evaluateCondition';
import { getGateRegistry } from './getGateRegistry';
import { makeGateCoordinate } from './makeGateCoordinate';
import { readGateNumber } from './readGateNumber';
import { resolveGateHost } from './resolveGateHost';

/**
 * Bind a condition at its host. Declarations that read one condition at one host share its decision.
 * @param unit - The template of the declaration.
 * @param field - The field the condition is stated for.
 * @param definition - The condition with its prerequisites.
 * @param context - The occurrence of the context in the root unit.
 * @returns The occurrence that decides it, or the refusal of a host or a read the template does not have.
 */
export function bindGateOccurrence(
  unit: CompileUnit,
  field: number,
  definition: GateInput,
  context: number,
): number | string {
  if (CONDITION_ANSWER_KEY in definition.condition)
    return getAnswerGate(unit, definition.condition.answer);
  const { compilation, graph, holders } = unit;
  const host = resolveGateHost(graph, field, definition.host.climbSteps);
  if (host < 0) return REFUSAL_DEPENDENCY;
  const reads = bindConditionReads(unit, definition, host, context);
  if (typeof reads === 'string') return reads;
  const number = readGateNumber(compilation.gateNumbers, definition);
  const registry = getGateRegistry(unit, host);
  const held = registry.get(number);
  if (held !== undefined) return held;
  const prerequisites: GateCoordinate[] = [];
  for (const required of definition.prerequisites) {
    const bound = bindGateOccurrence(unit, field, required, context);
    if (typeof bound === 'string') return bound;
    prerequisites.push(makeGateCoordinate(bound, required));
  }
  const at = addOccurrence(graph, GATE, graph.pointer[host], $.Root, -1, 0);
  graph.owner[at] = host;
  graph.boundGates ??= new Map();
  graph.boundGates.set(at, { input: definition, host, prerequisites });
  const declaration = describeGateDeclaration(definition);
  (graph.equationDeclarations ??= new Map()).set(at, () => declaration);
  // The arguments stand first, because a validator finds its named values by position.
  const consumed = [
    ...new Set([
      ...reads,
      ...prerequisites.map(({ occurrence }) => occurrence),
    ]),
  ];
  const places = reads.map((read) => consumed.indexOf(read));
  graph.formula[at] = (facts) =>
    evaluateCondition(
      definition,
      places.map((place) => facts[place]),
    );
  graph.reads[at] = consumed;
  holders.push(consumed);
  registry.set(number, at);
  return at;
}

/** The condition input retains the authored gate kind through its discriminant. */
function describeGateDeclaration({ schemaPath, condition }: GateInput) {
  const kind =
    GUARD_CONDITION_KEY in condition
      ? GATE_KIND_IF
      : CONDITION_PROPERTY_KEY in condition
        ? CONTROL_KEY.discriminator
        : CONTROL_KEY.active;
  return { schemaPath, kind };
}
