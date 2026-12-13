import type { CompileUnit } from '../../../../../types/compileUnit';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../types/engineContract/formInput';
import { readSelectedType } from '../../../../../utils/selections/readSelectedType';
import { isReferenceEdge } from '../isReferenceEdge';
import { readContributionFeature } from '../readContributionFeature';
import { readKindBits } from '../readKindBits';

/** Collect each reachable node type with the first candidate supplying its structural layout. */
export function collectSelectionRows(unit: CompileUnit, edges: readonly EdgeInput[], parent: number, coordinates: Map<number, EdgeInput[]>): string | undefined {
  for (const edge of edges) {
    if (edge.kind === 'virtual') return 'virtualGroup';
    if (isReferenceEdge(unit, parent, edge)) return 'ref';
    const kinds: (readonly Kind[])[] = [];
    for (const contribution of edge.contributions) {
      const refusal = readContributionFeature(contribution, true, false, false, true);
      if (refusal) return refusal;
      if (contribution.kinds) kinds.push(contribution.kinds.names);
    }
    if (needsStaticKinds(edge.contributions)) kinds.push(edge.shape.kinds);
    for (const names of kinds) {
      const bits = readKindBits(names);
      if (typeof bits === 'string') return bits;
      const type = readSelectedType(names);
      const candidates = coordinates.get(type) ?? [];
      if (!candidates.includes(edge)) candidates.push(edge);
      coordinates.set(type, candidates);
    }
  }
  return coordinates.size ? undefined : 'noType';
}

/** Static kinds can win when a declaration supplies no typed conjunction along its own gate path. */
function needsStaticKinds(contributions: readonly ContributionInput[]): boolean {
  return contributions.some((choice) => choice.role === 'declaration' &&
    !contributions.some((facet) => facet.kinds !== undefined && facet.declarationContext === 'conjunction' &&
      !facet.admissionOnly && facet.gates.every((gate) => choice.gates.some((other) =>
        other.schemaPath === gate.schemaPath && other.negated === gate.negated))));
}

