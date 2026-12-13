import type { ProjectedField } from '../../../types/projectedField';
import { discoveryFrontiers } from './discoveryFrontiers';

/**
 * Visit indexed ancestors and candidates in the same breadth-first order as the layout.
 * @param root - Completed projected field
 * @param kind - Frontier admitted by the requesting discovery rule
 * @yields Candidates and their enclosing lineage
 */
export function* visitDiscoveryFrontier(
  root: ProjectedField,
  kind: 'arrays' | 'recursive' | 'trimmed',
): IterableIterator<ProjectedField> {
  if (!discoveryFrontiers.get(root)?.[kind]) return;
  const pending = [root];
  for (const field of pending) {
    const children = discoveryFrontiers.get(field)?.[kind] ?? [];
    for (const child of children) pending.push(child);
    yield field;
  }
}
