import type { FormScenario } from '../types';

/** An incompatible array default is unread on load and edit. */
export const defaultFillUnionScenario = {
  name: 'union.default-fill',
  schema: { type: ['string', 'boolean'], default: [] },
  steps: [
    { action: 'reset', expect: { values: { '': undefined }, outputValue: undefined } },
    { action: 'setValue', path: '', value: undefined,
      expect: { values: { '': undefined }, outputValue: undefined } },
  ],
} satisfies FormScenario;
