import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { GUARD_CONDITION_KEY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';
import { GATE } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import { CONDITION_PROPERTY_KEY } from '../../../../../constants/gateCondition';
import type { CompileUnit } from '../../../../../types/compileUnit';
import { addOccurrence } from '../../addOccurrence';
import { bindConditionReads } from '../bindConditionReads';
import { evaluateCondition } from '../evaluateCondition';

/** Add the occurrence of a condition no declaration needed before. */
export function addGate(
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
    consumedOccurrences: consumed,
    known: new Map(),
    lists: [],
    names: new Map(),
    neededOccurrences: new Set(),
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
