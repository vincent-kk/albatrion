import type { FormScenario } from '../types';

/** A field whose value selects its own type never settles, so the input is discarded. */
export const directFeedbackScenario = {
  name: 'union.feedback-direct-selector',
  schema: { type: 'object', properties: {
    a: { type: ['string', 'boolean'] },
  }, allOf: [
    { controls: { active: './a === "0"' }, properties: { a: { type: 'boolean' } } },
    { controls: { active: './a !== "0"' }, properties: { a: { type: 'string' } } },
  ] },
  steps: [
    { action: 'setValue', path: '', value: { a: 0 }, expect: {
      values: { '/a': undefined }, outputValue: {},
      diagnostics: { status: 'degraded', cause: 'budget' },
    } },
  ],
} satisfies FormScenario;

/** Selecting through a derived copy does not settle either. */
export const indirectFeedbackScenario = {
  name: 'union.feedback-indirect-nonconvergent',
  schema: {
    ...directFeedbackScenario.schema,
    properties: {
      ...directFeedbackScenario.schema.properties,
      copy: { type: ['string', 'boolean'], controls: { derived: '../a' } },
    },
    allOf: [
      { controls: { active: './copy === "0"' }, properties: { a: { type: 'boolean' } } },
      { controls: { active: './copy !== "0"' }, properties: { a: { type: 'string' } } },
    ],
  },
  steps: [{ action: 'setValue', path: '', value: { a: 0 }, expect: {
    values: { '/a': undefined, '/copy': undefined }, outputValue: {},
    diagnostics: { status: 'degraded', cause: 'budget' },
  } }],
} satisfies FormScenario;
