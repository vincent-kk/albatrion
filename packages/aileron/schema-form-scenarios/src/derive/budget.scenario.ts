import type { FormScenario } from '../types';

/** Exhausted injection feedback preserves the first solved caller state. */
export const budgetScenario = {
  name: 'derive.feedback-budget',
  schema: { type: 'object', properties: {
    active: { type: 'boolean' },
    a: { type: 'number', controls: {
      derived: '../active ? ../b + 1 : undefined',
      injectTo: (value: unknown) => ({ '../b': Number(value) + 1 }),
    } },
    b: { type: 'number' },
  } },
  initialValue: { active: false, a: 0, b: 0 },
  steps: [{ action: 'setValue', path: '/active', value: true,
    expect: { outputValue: { active: true, a: 1, b: 0 },
      diagnostics: { status: 'degraded', exceededBudget: 'derive', iterations: 25 } } }],
} satisfies FormScenario;
