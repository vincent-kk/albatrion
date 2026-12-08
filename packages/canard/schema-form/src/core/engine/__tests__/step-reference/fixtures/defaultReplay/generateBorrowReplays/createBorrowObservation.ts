import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Supply a stable sibling and an opening during load so all four borrow counters have an observable route.
 * @param pick - Replay-local bounded sampler for the observed input
 * @returns Only the judge's observation holder
 */
export function createBorrowObservation(pick: BorrowChoice): BorrowPart {
  // openingCoverageReplayScenes exercises terminal source siblings and defaults from a load opening.
  return {
    schema: {
      type: 'object',
      properties: {
        tick: { type: 'number' }, open: { type: 'boolean' },
        box: { type: 'object', properties: { ready: { type: 'number', default: 1 }, raw: { type: 'number' } } },
      },
      allOf: [{ controls: { active: './open === false' }, properties: { box: { options: { terminal: true } } } }],
    },
    value: { tick: 0, open: false, box: { raw: 1 + pick(31) } },
    features: ['raw terminal', 'closing terminal', 'load opening'], actions: [],
  };
}
