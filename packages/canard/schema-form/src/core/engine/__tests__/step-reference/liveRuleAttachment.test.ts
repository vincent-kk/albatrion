import { expect, it } from 'vitest';

import { liveRuleSchema } from './liveRuleSchema';
import { play } from './play';
import { step } from './step';

it('evaluates a derived rule and calls a handler as soon as they attach to live fields', () => {
  const attached = play(
    liveRuleSchema,
    { flag: false, source: 'A', target: 'manual' },
    { path: '/flag', value: true },
  );
  expect(attached.readings.get('')?.output).toEqual({
    flag: true,
    source: 'A',
    target: 'A',
    receipt: 'A',
  });
  expect(attached.calls).toEqual([
    expect.objectContaining({ path: '/source', value: 'A' }),
  ]);
  const next = step(liveRuleSchema, attached.state, {
    path: '/source',
    value: 'B',
  });
  expect(next.readings.get('')?.output).toEqual({
    flag: true,
    source: 'B',
    target: 'B',
    receipt: 'B',
  });
});
