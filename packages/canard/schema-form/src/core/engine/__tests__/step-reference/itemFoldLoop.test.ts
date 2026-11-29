import { expect, it } from 'vitest';

import { step } from './step';

it('bounds repeated item fold selection within one Solve', () => {
  const schema = {
    type: 'array',
    allOf: [
      {
        controls: {
          active:
            '@.mode === "number" || (@.mode === "flip" && typeof ./0 !== "number")',
        },
        items: { type: 'number' },
      },
      {
        controls: {
          active:
            '@.mode === "string" || (@.mode === "flip" && typeof ./0 === "number")',
        },
        items: { type: 'string' },
      },
    ],
  };
  let current = step(schema, undefined, {
    kind: 'load',
    value: [9],
    context: { mode: 'number' },
  });
  expect(current.readings.get('')?.output).toEqual([9]);
  current = step(schema, current.state, {
    kind: 'context',
    value: { mode: 'string' },
  });
  current = step(schema, current.state, { path: '/0', value: 'text' });
  expect(current.readings.get('')?.output).toEqual(['text']);
  let sweeps = 0;
  const result = step(
    schema,
    current.state,
    { kind: 'context', value: { mode: 'flip' } },
    {},
    0,
    (event) => {
      if (event.kind === 'solve' && ++sweeps > 110)
        throw new Error('Fold selection exceeded the probe guard');
    },
  );
  expect(result.error).toEqual({
    kind: 'solve',
    members: [
      expect.objectContaining({ path: '' }),
      expect.objectContaining({ path: '' }),
    ],
  });
  expect(result.state.committed).toEqual(current.readings);
});
