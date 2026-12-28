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
import { describeGate } from './describeGate';
import { getGateRegistry } from './getGateRegistry';
import { makeGateCoordinate } from './makeGateCoordinate';
import { readGateNumber } from './readGateNumber';
import { resolveGateHost } from './resolveGateHost';

/** Bind the condition at its host, returning its owning graph and coordinate. */
export function bindGateOccurrence(
  unit: CompileUnit,
  field: number,
  definition: GateInput,
  context: number,
): [CompileUnit, number] | string {
  if (CONDITION_ANSWER_KEY in definition.condition)
    return [unit, getAnswerGate(unit, definition.condition.answer)];
  const located = resolveGateHost(unit, field, definition.host.climbSteps);
  if (!located) return REFUSAL_DEPENDENCY;
  const [owner, host] = located;
  const reads = bindConditionReads(owner, definition, host, context);
  if (typeof reads === 'string') return reads;
  const number = readGateNumber(unit.compilation.gateNumbers, definition);
  const registry = getGateRegistry(owner, host);
  const held = registry.get(number);
  if (held !== undefined) return [owner, held.local];
  const prerequisites: GateCoordinate[] = [];
  for (const required of definition.prerequisites) {
    const bound = bindGateOccurrence(unit, field, required, context);
    if (typeof bound === 'string') return bound;
    prerequisites.push(
      makeGateCoordinate(owner, bound, required, host, definition.host.climbSteps),
    );
  }
  const at = addOccurrence(
    owner.graph,
    GATE,
    owner.graph.pointer[host],
    $.Root,
    -1,
    0,
  );
  owner.graph.owner[at] = host;
  owner.graph.boundGates ??= new Map();
  owner.graph.boundGates.set(at, { input: definition, host, prerequisites });
  const declaration = describeGateDeclaration(definition);
  (owner.graph.equationDeclarations ??= new Map()).set(at, () => declaration);
  // The arguments stand first, because a validator finds its named values by position.
  const consumed = [
    ...new Set([
      ...reads,
      ...prerequisites.map(({ occurrence }) => occurrence),
    ]),
  ];
  const places = reads.map((read) => consumed.indexOf(read));
  owner.graph.formula[at] = (facts) =>
    evaluateCondition(
      definition,
      places.map((place) => facts[place]),
    );
  owner.graph.reads[at] = consumed;
  owner.holders.push(consumed);
  registry.set(number, { local: at, chain: describeGate(definition) });
  return [owner, at];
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
