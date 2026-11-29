import { expect, it } from 'vitest';

import { step } from './step';

it('chooses a different survivor when undecided direct gates start live', () => {
  const schema = {
    properties: {
      a: { controls: { active: '../b === undefined' } },
      b: { controls: { active: '../a === undefined' } },
    },
  };
  const load = { kind: 'load', value: { a: 'a', b: 'b' } } satisfies Parameters<
    typeof step
  >[2];
  const alternate = { undecidedDirectStartsLive: true };
  expect(step(schema, undefined, load).readings.get('')?.output).toEqual({
    a: 'a',
  });
  expect(
    step(schema, undefined, load, alternate).readings.get('')?.output,
  ).toEqual({ b: 'b' });
});
