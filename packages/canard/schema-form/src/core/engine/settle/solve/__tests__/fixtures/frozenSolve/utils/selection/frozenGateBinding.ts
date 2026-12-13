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
  const host = findProjectedField(root, occurrence.host);
  const facts: unknown[] = [
    host?.source.slot,
    host?.source.instance,
    host?.template.id,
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
  if (occurrence.rawTarget !== undefined) {
    const field = findProjectedField(root, occurrence.rawTarget);
    facts.push(
      field?.source.slot,
      field?.source.instance,
      field?.template.id,
      field?.source.nodeType,
      field?.strategy,
      field?.isLive,
      field?.source.rawContainer,
      ...(occurrence.readsStoredHost ? [] : [
        field?.isSuppliedByFormula,
        field?.isSuppliedByFormula ? field.raw : field?.source.array?.rawExtras,
      ]),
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
