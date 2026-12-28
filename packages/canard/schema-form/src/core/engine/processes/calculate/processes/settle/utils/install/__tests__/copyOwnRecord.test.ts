import { expect, it } from 'vitest';

import { compileForm } from '../../../operate/utils/__tests__/fixtures/createEngineState';
import {
  NUMBER,
  mount,
} from '../../../operate/utils/__tests__/fixtures/drawnInputs';
import { copyOwnRecord } from '../copyOwnRecord';

/** A record that is not divided yet still has the values of the fields, which are no keys of the object. */
it.each([
  ['takes every key of a divided record', true, { a: 1, t: 2 }],
  ['leaves the fields out of an undivided one', false, { t: 2 }],
])('%s', (_, isDivided, own) => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: { a: NUMBER },
    } as Parameters<typeof compileForm>[0]),
    {},
  );
  const state = form.state!;
  const record = { a: 1, t: 2 };
  state.stored[state.slot[0]] = record;
  if (isDivided) state.ownRecords.add(record);
  const copy = copyOwnRecord(state, 0);
  expect(copy).toEqual(own);
  expect(copy).not.toBe(record);
});
