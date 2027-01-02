import type { FormScenario } from '../types';

/** Null, which a string item reads as no value, is filtered from the output tail while the item positions remain. */
export const omitTrailingEmptyScenario = {
  name: 'array.omit-trailing-empty',
  description: 'TEST-018 VALUE-034: omitTrailingEmpty trims only the output tail.',
  schema: { type: 'array', items: { type: 'string' }, options: { omitTrailingEmpty: true } },
  steps: [
    { action: 'setValue', path: '', value: ['a', null, null], expect: {
      shape: { '/0': 'present', '/1': 'present', '/2': 'present' },
      values: { '': ['a', undefined, undefined] }, outputValue: ['a'],
    } },
    { action: 'setValue', path: '', value: ['a', null, 'z'], expect: {
      shape: { '/1': 'present' }, outputValue: ['a', undefined, 'z'],
    } },
  ],
} as const satisfies FormScenario;
