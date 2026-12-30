import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import { GATE } from '../../../../../../structures/graph/constants/occurrenceKinds';
import {
  CONDITION_ANSWER_KEY,
  CONDITION_PROPERTY_KEY,
} from '../../../../constants/gateCondition';
import type { CompileUnit, DecidedGate, WayStep } from '../../../../types/compileUnit';
import { addOccurrence } from '../addOccurrence';
import { getAnswerGate } from '../bindTemplateRoot/getAnswerGate';
import { bindConditionReads } from './bindConditionReads';
import { bindJoinedGate, isJoinedGate } from './bindJoinedGate';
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
 * @returns What decides it, or the refusal of a host or a read the template does not have.
 */
export function bindGateOccurrence(
  unit: CompileUnit,
  field: number,
  definition: GateInput,
  context: number,
): DecidedGate {
  if (CONDITION_ANSWER_KEY in definition.condition)
    return { occurrence: getAnswerGate(unit, definition.condition.answer) };
  const host = resolveGateHost(unit.graph, field, definition.host.climbSteps);
  if (host < 0)
    throw new Error(
      `internal: no host in the template for ${definition.schemaPath}`,
    );
  // One that is always open takes no part in what waits for it (`joinGates`).
  if (isJoinedGate(definition))
    return { occurrence: bindJoinedGate(unit, host, definition, context)! };
  const registry = getGateRegistry(unit, host);
  const name = nameGate(definition);
  const at = registry.get(name) ?? addGate(unit, host, definition, context);
  registry.set(name, at);
  const ways = unit.gateWays?.get(at);
  if (!ways) return { occurrence: at };
  const known = ways.known.get(definition);
  if (known) return known;
  const steps: WayStep[] = [];
  for (const required of definition.prerequisites) {
    const bound = bindGateOccurrence(unit, field, required, context);
    const needed = makeGateCoordinate(bound.occurrence, required);
    steps.push({ needed, way: bound.way });
  }
  const path = JSON.stringify(steps);
  let occurrence = at;
  // A condition is given out only with a way, so nothing waits for one that has none yet, and a way through conditions that it
  // needs already leads nowhere new.
  const addsNeed =
    ways.lists.length > 0 &&
    steps.some((step) => !ways.needed.has(step.needed.occurrence));
  if (addsNeed && waitsFor(unit, steps, at)) {
    const apart = name + path;
    occurrence = registry.get(apart) ?? addGate(unit, host, definition, context);
    registry.set(apart, occurrence);
  }
  const { lists, names, needed } = unit.gateWays!.get(occurrence)!;
  const way = names.get(path) ?? lists.push(steps) - 1;
  names.set(path, way);
  for (const step of steps) needed.add(step.needed.occurrence);
  const decided = { occurrence, way };
  ways.known.set(definition, decided);
  return decided;
}

/** Add the occurrence of a condition no declaration needed before. */
function addGate(
  unit: CompileUnit,
  host: number,
  definition: GateInput,
  context: number,
): number {
  const reads = bindConditionReads(unit, definition, host, context);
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
    lists: [],
    names: new Map(),
    needed: new Set(),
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
