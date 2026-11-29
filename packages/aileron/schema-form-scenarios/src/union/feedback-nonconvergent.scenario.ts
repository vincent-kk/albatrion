import type { FormScenario } from '../types';

/** Direct type selection reads its own admitted raw input. */
export const nonconvergentFeedbackScenario = {
  name: 'union.feedback-nonconvergent',
  schema: { type: 'object', properties: {
    a: { type: ['string', 'boolean'] },
  }, allOf: [
    { controls: { active: './a === "0"' }, properties: { a: { type: 'boolean' } } },
    { controls: { active: './a !== "0"' }, properties: { a: { type: 'string' } } },
  ] },
  steps: [
    { action: 'setValue', path: '', value: { a: 0 }, expect: {
      values: { '/a': '0' }, outputValue: { a: '0' },
      diagnostics: { status: 'stable' },
    } },
    { action: 'batch', steps: [], expect: {
      diagnostics: { cause: 'budget', exceededBudget: 'transition' },
    } },
  ],
} satisfies FormScenario;

/** Selecting through a derived copy can exhaust the loop budget. */
export const indirectFeedbackScenario = {
  name: 'union.feedback-indirect-nonconvergent',
  schema: {
    ...nonconvergentFeedbackScenario.schema,
    properties: {
      ...nonconvergentFeedbackScenario.schema.properties,
      copy: { type: ['string', 'boolean'], controls: { derived: '../a' } },
    },
    allOf: [
      { controls: { active: './copy === "0"' }, properties: { a: { type: 'boolean' } } },
      { controls: { active: './copy !== "0"' }, properties: { a: { type: 'string' } } },
    ],
  },
  steps: [{ action: 'setValue', path: '', value: { a: 0 }, expect: {
    values: { '/a': false, '/copy': '0' }, outputValue: { a: false, copy: '0' },
    diagnostics: { status: 'degraded', cause: 'budget' },
  } }],
} satisfies FormScenario;
