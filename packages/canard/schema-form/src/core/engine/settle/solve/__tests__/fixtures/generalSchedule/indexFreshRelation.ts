import type { LoadProtection } from '../../../../types/sourceState';
import type { Equation } from '../frozenSolve/types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import { collectReplacementPointers } from '../frozenSolve/utils/graph/collectReplacementPointers';
import { collectWriterReaders } from '../frozenSolve/utils/graph/equationDependencies/collectWriterReaders';
import { indexEquationReads } from '../frozenSolve/utils/graph/equationDependencies/indexEquationReads';

/**
 * Find each predecessor that could change a read, declaration or inherited base.
 * @param equations - Bound writers and readers in declaration order
 * @param root - Current layout, including arrays that may trim their suffix
 * @param trimmed - Array outputs that can mask positions at this layout
 * @param load - Scope in which a default can defer a formula
 * @returns Reader-to-writer relation indexed by the same equation ordinals
 */
export const indexFreshRelation = (
  equations: readonly Equation[],
  root: ProjectedField,
  trimmed: readonly string[],
  load: LoadProtection | undefined,
): number[][] => {
  if (equations.length === 0) return [];
  const index = indexEquationReads(equations.entries(), trimmed, load);
  const replacements = collectReplacementPointers(
    root,
    new Set(index.raw.keys()),
    index.stored.keys(),
  );
  const edges: number[][] = equations.map(() => []);
  for (const [ordinal, writer] of equations.entries())
    collectWriterReaders(index, writer, ordinal, replacements, (reader) => {
      const predecessors = edges[reader];
      if (predecessors.at(-1) !== ordinal) predecessors.push(ordinal);
    });
  return edges;
};
