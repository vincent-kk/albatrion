import type { BoundGate } from '../../../types/boundGate';
import type { GateProof } from '../../../types/checkpointRegister';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { findProjectedField } from '../../projection/findProjectedField';

/**
 * Read the evidence that must agree when the supplied argument values agree.
 * @param state - Mounted predicate and canonical prerequisite registers
 * @param gate - Concrete gate, addressed by kind, authored position, host and raw target
 * @param root - Projection available at this gate's evaluation position
 * @param readings - Actual ordered argument values or ordered entries of the named-property view
 * @returns Binding, admission, raw supplier and argument facts for this decision cell
 */
export function readGateEvidence(
  state: ProjectionState,
  gate: BoundGate,
  root: ProjectedField,
  readings: readonly unknown[],
): GateProof {
  const host = findProjectedField(root, gate.host);
  const binding: unknown[] = [
    gate.gate,
    gate.declaration.id,
    host?.source.slot,
    host?.source.instance,
    host?.template.id,
    readings.length,
  ];
  const facts: unknown[] = [];
  if (gate.gate.kind === 'if') facts.push(state.input.blueprint.schema, state.input.predicate);
  if (gate.rawTarget !== undefined) {
    const target = findProjectedField(root, gate.rawTarget);
    facts.push(
      target?.source.slot,
      target?.source.instance,
      target?.source.nodeType,
      target?.template.id,
      target?.strategy,
      target?.isLive,
      target?.source.rawContainer,
      ...(gate.readsStoredHost ? [] : [
        target?.isSuppliedByFormula,
        target?.isSuppliedByFormula ? target.raw : undefined,
      ]),
    );
  }
  const alternatives = gate.admission?.alternatives;
  if (alternatives || gate.prerequisites.length) {
    for (const alternative of alternatives ?? [gate]) {
      facts.push(alternative.prerequisites.length);
      for (const clause of alternative.prerequisites)
        facts.push(clause.key, clause.gate.isNegated, state.decisions.get(clause.key));
    }
  }
  return binding.concat(facts, readings);
}
