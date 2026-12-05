import type { BoundGate } from '../../../../../types/boundGate';
import type { ProjectedField } from '../../../../../types/projectedField';
import type { ProjectionState } from '../../../../../types/projectionState';
import { findProjectedField } from '../projection/findProjectedField';

/**
 * Discover the binding independently from the frozen projection at the invocation.
 * @param state - Fixed inputs, mount predicate and the current prefix
 * @param occurrence - Bound declaration with its admission alternatives
 * @param root - Current frozen projection
 * @returns Ordered evidence for the independent call oracle
 */
export function frozenGateBinding(
  state: ProjectionState,
  occurrence: BoundGate,
  root: ProjectedField,
): unknown[] {
  const facts: unknown[] = [
    occurrence.declaration.id,
    occurrence.gate.kind,
    occurrence.gate.schemaPath,
    occurrence.gate.condition,
    occurrence.expression,
    occurrence.host,
    occurrence.rawTarget,
    ...occurrence.reads,
    occurrence.gate.kind === 'if' ? state.input.predicate : undefined,
    occurrence.gate.kind === 'if' ? state.input.blueprint.schema : undefined,
  ];
  for (const path of [occurrence.host, occurrence.rawTarget]) {
    const field = path === undefined ? undefined : findProjectedField(root, path);
    facts.push(
      field?.source.slot,
      field?.source.instance,
      field?.source.nodeType,
      field?.template.id,
      field?.strategy,
      field?.isLive,
    );
  }
  if (occurrence.rawTarget !== undefined) {
    const field = findProjectedField(root, occurrence.rawTarget);
    facts.push(
      field?.isSuppliedByFormula,
      field?.source.rawContainer,
      field?.isSuppliedByFormula ? field.raw : field?.source.array?.rawExtras,
    );
  }
  const alternatives = occurrence.admission?.alternatives ?? [occurrence];
  facts.push(alternatives.length);
  for (const alternative of alternatives) {
    facts.push(alternative.prerequisites.length);
    for (const clause of alternative.prerequisites)
      facts.push(clause.key, clause.gate.isNegated, state.decisions.get(clause.key));
  }
  return facts;
}
