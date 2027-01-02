import type { FormScenario } from '../types';

/** Every item of a list written whole is new and receives its default. */
export const landing202Scenario = {
  name: 'array.landing-202',
  description: 'LANDING-202 LANDING-203: a whole write replaces every item, so each one fills a to x.',
  schema: { type: 'array', items: { type: 'object', properties: {
    a: { type: 'string', default: 'x' },
  } } },
  initialValue: [{}],
  steps: [
    { action: 'setValue', path: '', value: [{}], expect: { outputValue: [{ a: 'x' }] } },
    { action: 'setValue', path: '', value: [{}, {}], expect: {
      identity: { '/0': '/0' }, shape: { '/1': 'present' },
      outputValue: [{ a: 'x' }, { a: 'x' }],
    } },
  ],
} satisfies FormScenario;
