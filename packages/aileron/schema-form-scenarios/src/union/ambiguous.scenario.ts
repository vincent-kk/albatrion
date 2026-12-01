import type { FormScenario } from '../types';

/** Ambiguous scalar conversion leaves the caller's source unread. */
export const ambiguousScenario = {
  name: 'union.ambiguous',
  schema: { type: ['string', 'boolean'] },
  steps: [
    { action: 'setValue', path: '', value: 1,
      expect: { values: { '': undefined }, outputValue: undefined } },
    { action: 'setValue', path: '', value: 0,
      expect: { values: { '': undefined }, outputValue: undefined } },
  ],
} satisfies FormScenario;
