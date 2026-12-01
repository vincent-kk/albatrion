import type { FormScenario } from '../types';

/** A default with two distinct scalar conversions is unread on load and edit. */
export const defaultFillUnionScenario = {
  name: 'union.default-fill',
  schema: { type: ['string', 'boolean'], default: 0 },
  steps: [
    { action: 'reset', expect: { values: { '': undefined }, outputValue: undefined } },
    { action: 'setValue', path: '', value: undefined,
      expect: { values: { '': undefined }, outputValue: undefined } },
  ],
} satisfies FormScenario;
