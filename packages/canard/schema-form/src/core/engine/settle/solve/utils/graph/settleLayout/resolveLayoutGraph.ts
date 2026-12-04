import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Equation } from '../../../types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { equationDependencies } from '../equationDependencies';
import { stronglyConnected } from '../stronglyConnected';

/** Evidence of an empty relation, scoped to the current mounted binding owner. */
const edgelessRelations = new WeakMap<object, string>();

/**
 * Enumerate the singleton components of an empty relation in schedule order.
 * @param count - Number of bound occurrences
 * @param reverse - Whether independent components are traversed in reverse order
 * @yields The ordinal of each predecessorless occurrence
 */
function* iterateIsolatedComponents(count: number, reverse: boolean) {
  for (let index = 0; index < count; index++)
    yield [reverse ? count - 1 - index : index];
}

/**
 * Resolve ordered predecessor edges and components for the current layout.
 * @param state - Solve inputs and current root binding evidence
 * @param equations - All admitted or dormant equations in declaration order
 * @param layout - Candidate tree supplying potential raw replacements
 * @param trimmed - Array output addresses with a possible trailing mask
 * @param reverse - Whether independent components are traversed in reverse order
 * @returns Predecessor rows and their dependency-compatible traversal
 */
export function resolveLayoutGraph(
  state: ProjectionState,
  equations: readonly Equation[],
  layout: ProjectedField,
  trimmed: readonly string[],
  reverse: boolean,
): {
  readonly edges: readonly (readonly number[])[];
  readonly components: Iterable<readonly number[]>;
} {
  const { blueprint, canonicalBindings } = state.input;
  const owner =
    blueprint.capabilities.isBranchless && blueprint.root.kind === 'object'
      ? canonicalBindings?.owner
      : undefined;
  // Load-only reader incidences enter the relation through gate writers.
  const signature =
    owner &&
    equations.length > 0 &&
    equations.every(({ kind }) => kind === 'derived')
      ? JSON.stringify([
          trimmed,
          equations.map(({ rule, targets }) => [rule.reads, [...targets]]),
        ])
      : undefined;
  if (
    owner &&
    signature !== undefined &&
    edgelessRelations.get(owner) === signature
  )
    return {
      edges: equations.map(() => EMPTY_ARRAY),
      components: iterateIsolatedComponents(equations.length, reverse),
    };

  const edges = equationDependencies(
    equations,
    layout,
    trimmed,
    state.input.load,
  );
  if (owner) {
    if (signature !== undefined && edges.every((row) => row.length === 0))
      edgelessRelations.set(owner, signature);
    else edgelessRelations.delete(owner);
  }
  return { edges, components: stronglyConnected(edges, reverse) };
}
