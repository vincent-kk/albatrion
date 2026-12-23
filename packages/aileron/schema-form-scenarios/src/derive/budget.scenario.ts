import type { FormScenario } from '../types';

/** Exhausted injection feedback discards the whole write and keeps the previous form. */
export const budgetScenario = {
  name: 'derive.feedback-budget',
  schema: { type: 'object', properties: {
    active: { type: 'boolean' },
    a: { type: 'number', controls: {
      derived: '../active ? ../b + 1 : undefined',
      inject: (value: unknown) => ({ '../b': Number(value) + 1 }),
    } },
    b: { type: 'number' },
  } },
  initialValue: { active: false, a: 0, b: 0 },
  steps: [{ action: 'setValue', path: '/active', value: true,
    expect: { outputValue: { active: false, a: 0, b: 0 },
      diagnostics: { status: 'degraded', exceededBudget: 'inject' } } }],
} satisfies FormScenario;
