import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/**
 * Family 5 of the settlement requirement sheet: the candidates the current model left "not determined", each settled
 * by a scene.
 */
export const undeterminedCandidateEntries: readonly RequirementEntry[] = [
  {
    line: 'P4: a child gate reads a sibling the root primes out',
    scene: findCatalogScene('settlement/child-gate-reads-a-primed-out-sibling'),
  },
  {
    line: 'derived write on a node present only in a middle pass',
    scene: findCatalogScene('settlement/derived-write-to-middle-pass-node'),
  },
];
