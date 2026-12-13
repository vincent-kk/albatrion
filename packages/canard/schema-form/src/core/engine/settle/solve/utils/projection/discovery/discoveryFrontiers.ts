import type { ProjectedField } from '../../../types/projectedField';

/** The distinct consumer-specific children of an indexed discovery branch. */
interface DiscoveryFrontier {
  /** Descendant branches with an outstanding array expansion, in layout order. */
  readonly arrays?: Iterable<ProjectedField>;
  /** Branches with a recursive request, including the ancestors that supply lineage. */
  readonly recursive?: Iterable<ProjectedField>;
  /** Public branches with a possible trailing array mask. */
  readonly trimmed?: Iterable<ProjectedField>;
}

/** Indexed projection frontiers live exactly as long as their projected field. */
export const discoveryFrontiers = new WeakMap<ProjectedField, DiscoveryFrontier>();
