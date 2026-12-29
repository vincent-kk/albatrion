import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { GATE } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';
import { REFUSAL_DEPENDENCY } from '../../../../constants/compileRefusal';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';
import { getAnswerGate } from '../bindTemplateRoot/getAnswerGate';
import { bindConditionReads } from './bindConditionReads';
import { evaluateCondition } from './evaluateCondition';
import { getGateRegistry } from './getGateRegistry';
import { makeGateCoordinate } from './makeGateCoordinate';
import { nameGate } from './nameGate';
import { waitsFor } from './bindGateOccurrence/waitsFor';
import { resolveGateHost } from './resolveGateHost';

/**
 * Bind a condition at its host. All declarations that read one condition at one host share its decision, whichever way
 * leads them there; `bindGateWays` binds what the decision waits for once all of them are known. A way that would make the
 * decision wait for itself has a decision of its own: a definition can be a piece of itself, and two can bring each other.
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
  const host = resolveGateHost(unit.graph, field, definition.host.climbSteps);
  if (host < 0) return REFUSAL_DEPENDENCY;
  const registry = getGateRegistry(unit, host);
  const name = nameGate(definition);
  const at = registry.get(name) ?? addGate(unit, host, definition, context);
  if (typeof at === 'string') return at;
  registry.set(name, at);
  const ways = unit.gateWays?.get(at);
  if (!ways) return at;
  const known = ways.known.get(definition);
  if (known !== undefined) return known;
  const list: GateCoordinate[] = [];
  for (const required of definition.prerequisites) {
    const bound = bindGateOccurrence(unit, field, required, context);
    if (typeof bound === 'string') return bound;
    list.push(makeGateCoordinate(bound, required));
  }
  const way = JSON.stringify(list);
  if (!waitsFor(unit, list, at)) {
    ways.known.set(definition, at);
    ways.lists.set(way, list);
    return at;
  }
  const apart = registry.get(name + way) ?? addGate(unit, host, definition, context);
  if (typeof apart === 'string') return apart;
  registry.set(name + way, apart);
  ways.known.set(definition, apart);
  unit.gateWays!.get(apart)!.lists.set(way, list);
  return apart;
}

/** Add the occurrence of a condition no declaration needed before, or refuse a read of it. */
function addGate(
  unit: CompileUnit,
  host: number,
  definition: GateInput,
  context: number,
): number | string {
  const reads = bindConditionReads(unit, definition, host, context);
  if (typeof reads === 'string') return reads;
  const { graph } = unit;
  const at = addOccurrence(graph, GATE, graph.pointer[host], $.Root, -1, 0);
  graph.owner[at] = host;
  const declaration = describeGateDeclaration(definition);
  (graph.equationDeclarations ??= new Map()).set(at, () => declaration);
  // The arguments stand first, because a validator finds its named values by position.
  const consumed = [...new Set(reads)];
  const places = reads.map((read) => consumed.indexOf(read));
  graph.formula[at] = (facts) =>
    evaluateCondition(
      definition,
      places.map((place) => facts[place]),
    );
  graph.reads[at] = consumed;
  unit.holders.push(consumed);
  (unit.gateWays ??= new Map()).set(at, {
    input: definition,
    host,
    consumed,
    known: new Map(),
    lists: new Map(),
  });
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
