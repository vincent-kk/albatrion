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
import { CONDITION_PROPERTY_KEY } from '../../../../constants/gateCondition';
import { addOccurrence } from '../addOccurrence';
import { bindConditionReads } from './bindConditionReads';
import { bindGuardSource } from './bindGuardSource';
import { evaluateCondition } from './evaluateCondition';
import { gateIdentity } from './gateIdentity';
import { makeGateCoordinate } from './makeGateCoordinate';
import { resolveGateHost } from './resolveGateHost';

/** Bind the condition at its host, returning its owning graph and coordinate. */
export function bindGateOccurrence(
  unit: CompileUnit,
  field: number,
  definition: GateInput,
  context: number,
): [CompileUnit, number] | string {
  const located = resolveGateHost(unit, field, definition.host.climbSteps);
  if (!located) return REFUSAL_DEPENDENCY;
  const [owner, host] = located;
  const reads = bindConditionReads(owner, definition, host, context);
  if (typeof reads === 'string') return reads;
  const rawTarget =
    GUARD_CONDITION_KEY in definition.condition &&
    definition.perTarget &&
    owner === unit &&
    reads.includes(field)
      ? field
      : -1;
  const key = gateIdentity(definition, owner.graph.slot[host], rawTarget);
  const registry = (owner.boundGateIds ??= new Map());
  const held = registry.get(key);
  if (held !== undefined) return [owner, held];
  const prerequisites: GateCoordinate[] = [];
  for (const required of definition.prerequisites) {
    const bound = bindGateOccurrence(unit, field, required, context);
    if (typeof bound === 'string') return bound;
    prerequisites.push(
      makeGateCoordinate(owner, bound[0], bound[1], required),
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
  const storedHost = bindGuardSource(
    owner,
    definition,
    host,
    rawTarget,
    reads,
    at,
  );
  owner.graph.boundGates.set(at, {
    input: definition,
    host,
    rawTarget,
    prerequisites,
    reads,
    storedHost,
  });
  const declaration = describeGateDeclaration(definition);
  (owner.graph.equationDeclarations ??= new Map()).set(at, () => declaration);
  const consumed = [
    ...new Set([
      ...reads.filter((read) => read !== -1),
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
  owner.holders.push(reads, consumed);
  registry.set(key, at);
  owner.graph.rawReaders ??= new Map();
  if (rawTarget >= 0) {
    const readers =
      owner.graph.rawReaders.get(owner.graph.slot[rawTarget]) ?? [];
    readers.push(at);
    owner.graph.rawReaders.set(owner.graph.slot[rawTarget], readers);
  }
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
