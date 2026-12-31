import { expect, it } from 'vitest';

import {
  batchSourceHistories,
  batchSourceMembers,
  batchSourceSchema,
} from './fixtures/batchSourceLifetime';
import { step } from './step';

it.each(batchSourceHistories)(
  'holds the source when batched $title',
  ({ on, writes }) => {
    const schema = batchSourceSchema;
    const load = step(schema, undefined, {
      kind: 'load',
      value: { k: 'a', on, x: '3' },
    });
    const members = batchSourceMembers(on, writes);
    const batched = step(schema, load.state, {
      kind: 'batch',
      writes: members,
    });
    const singles = members.reduce(
      (prior, member) => step(schema, prior.state, member),
      load,
    );
    expect(batched.state).toEqual(singles.state);
    const switched = step(schema, batched.state, { path: '/k', value: 'b' });
    const live = step(schema, switched.state, { path: '/on', value: true });
    expect(live.readings.get('/x')?.isLive).toBe(true);
    // The reference keeps what is written to a hidden field; the engine and the model drop it (`engine-readings`).
    expect(live.readings.get('/x')?.value).toBe(writes ? 12 : 3);

    if (!on) {
      const neverHeld = step(schema, load.state, { path: '/k', value: 'b' });
      const admitted = step(schema, neverHeld.state, {
        path: '/on',
        value: true,
      });
      expect(admitted.readings.get('/x')?.value).toBe(3);
    }
  },
);
