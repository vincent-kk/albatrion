import type { FormScenario } from '../types';

/** VALIDATE-051: a rejected source at an optional union is absent from validation. */
export const unionTypeScenario = {
  name: 'validation.union-type-error-on-node',
  schema: { type: 'object', properties: {
    choice: { type: ['string', 'number'] },
  } },
  steps: [
    { action: 'setValue', path: '', value: { choice: { wrong: true } },
      expect: { shape: { '/choice': 'present' },
        values: { '/choice': undefined },
        outputValue: {},
        errors: { '/choice': [] } } },
  ],
} satisfies FormScenario;
