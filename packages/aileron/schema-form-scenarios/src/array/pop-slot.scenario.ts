import type { FormScenario } from '../types';

/** Popping retires the last item and preserves the array's loaded default. */
export const popSlotScenario = {
  name: 'array.pop-slot',
  description: 'TEST-018 NODE-051 WRITE-095: pop removes only the trailing slot.',
  schema: { type: 'array', items: { type: 'string' } },
  initialValue: ['a', 'b'],
  steps: [{ action: 'pop', path: '', expect: {
    result: 'b', identity: { '/0': '/0' }, shape: { '/1': 'absent' },
    defaultValues: { '': ['a', 'b'] }, outputValue: ['a'],
  } }],
} satisfies FormScenario;
