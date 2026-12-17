import type { FormScenario } from '../types';

/** An exact self-typing read of the caller number selects the boolean view. */
export const convergentFeedbackScenario = {
  name: 'union.feedback-convergent',
  schema: { type: 'object', properties: {
    a: { type: ['string', 'boolean'] },
  }, allOf: [
    { controls: { active: './a === 0' }, properties: { a: { type: 'boolean' } } },
    { controls: { active: './a !== 0' }, properties: { a: { type: 'string' } } },
  ] },
  steps: [{ action: 'setValue', path: '', value: { a: 0 },
    expect: { values: { '/a': false }, outputValue: { a: false },
      diagnostics: { status: 'stable' } } }],
} satisfies FormScenario;
