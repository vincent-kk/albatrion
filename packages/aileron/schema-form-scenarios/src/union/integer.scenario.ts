import type { FormScenario } from '../types';

/** The integer kind reads finite fractions, even when string is also selected. */
export const integerScenario = {
  name: 'union.integer',
  schema: { type: ['integer', 'string'] },
  steps: [{ action: 'setValue', path: '', value: 12.5,
    expect: { values: { '': 12.5 }, outputValue: 12.5 } }],
} satisfies FormScenario;
