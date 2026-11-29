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
  {
    line: 'unsetValue fires again on a fresh load',
    scene: {
      id: 'requirements/unset-fires-again-on-a-fresh-load',
      origin:
        'settlement oracle, reduced one-direction mismatch: a field written after its unsetValue fired is cleared by a fresh load whose condition holds',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'string' },
          y: { type: 'string', controls: { unsetValue: "../a === 'a'" } },
        },
      },
      load: { a: 'b' },
      steps: [
        { set: '/a', value: 'a' },
        { set: '/y', value: 'v' },
        { note: 'live' },
        { reload: { a: 'a', y: 'v' } },
      ],
      probes: ['value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: { 'live: value /y': 'v', 'value /y': undefined },
    },
  },
];
