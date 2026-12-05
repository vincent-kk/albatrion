import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/**
 * Family 5 of the settlement requirement sheet: the candidates the current model left "not determined", each settled
 * by a scene.
 */
export const undeterminedCandidateEntries: readonly RequirementEntry[] = [
  {
    line: 'settlement/child-gate-reads-a-primed-out-sibling',
    scene: findCatalogScene('settlement/child-gate-reads-a-primed-out-sibling'),
  },
  {
    line: 'settlement/derived-write-to-middle-pass-node',
    scene: findCatalogScene('settlement/derived-write-to-middle-pass-node'),
  },
];
