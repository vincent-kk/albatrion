import { expect, it } from 'vitest';

import { namedSlotSchema as schema } from './fixtures/slotOriginals';
import { step } from './step';

it('refuses a retired instance while resetting the slot by path', () => {
  const load = step(schema, undefined, {
    kind: 'load',
    value: { k: 'a', x: '3' },
  });
  const instance = load.readings.get('/x')!.instance;
  const switched = step(schema, load.state, { path: '/k', value: 'b' });
  const refused = step(schema, switched.state, { kind: 'resetHeld', instance });
  expect(refused.warnings).toEqual(['detached-write']);
  expect(refused.readings.get('/x')?.value).toBe(7);
  const reset = step(schema, refused.state, { kind: 'reset', path: '/x' });
  const twin = step(schema, undefined, {
    kind: 'load',
    value: { k: 'b', x: '3' },
  });
  expect(reset.readings.get('/x')?.value).toBe(3);
  expect(reset.readings.get('/x')?.value).toBe(twin.readings.get('/x')?.value);
});
