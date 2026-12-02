import type { FormScenario } from '../types';

/** String conversion takes precedence for non-matching numbers. */
export const stringFirstScenario = {
  name: 'union.string-first',
  schema: { type: ['string', 'boolean'] },
  steps: [
    { action: 'setValue', path: '', value: 1,
      expect: { values: { '': '1' }, outputValue: '1' } },
    { action: 'setValue', path: '', value: 0,
      expect: { values: { '': '0' }, outputValue: '0' } },
  ],
} satisfies FormScenario;
