import type { ProjectedField } from '../../../types/projectedField';
import { defaultCapturePaths } from './defaultCapturePaths';
import { discoveryFrontiers } from './discoveryFrontiers';

/** Channels indexed by each branch's ordered child contributions. */
export const enum ChildFrontier {
  All = 0,
  Array = 1,
  Recursive = 2,
  Trimmed = 4,
  Default = 8,
  Loaded = 16,
  VirtualTuple = 32,
}

/**
 * Read the reach contributed by one already indexed child.
 * @param field - Child in this projection version
 * @param publishesTuples - Whether live virtual views are published as separate tuple readings
 * @returns The discovery and default channels that reach this child
 */
export function readChildFrontier(
  field: ProjectedField,
  publishesTuples: boolean,
): ChildFrontier {
  if (publishesTuples && field.isLive && field.template.fields !== undefined)
    return ChildFrontier.VirtualTuple;
  const frontier = discoveryFrontiers.get(field);
  const paths = defaultCapturePaths.get(field);
  return (
    (frontier?.arrays ? ChildFrontier.Array : 0) |
    (frontier?.recursive ? ChildFrontier.Recursive : 0) |
    (frontier?.trimmed ? ChildFrontier.Trimmed : 0) |
    (paths?.hasOrdinaryCandidate ? ChildFrontier.Default : 0) |
    (paths ? ChildFrontier.Loaded : 0)
  );
}
