import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('uses the raw union source only for the type selector of that same field', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      toggle: { type: 'boolean' },
      receipt: {
        type: 'string',
        controls: { active: 'typeof ../p === "number"' },
      },
    },
    allOf: [
      {
        controls: { active: 'typeof ./p === "string" && ./toggle === true' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const source = { p: '2', toggle: 'true', receipt: 'visible' };
  const result = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(result.kind).toBe('solved');
  expect(reference.error).toBeUndefined();
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
  expect(
    [...result.view.fields.values()].find(
      ({ context }) => context.dataPath === '/p',
    )?.types,
  ).toEqual(reference.readings.get('/p')?.types);
  expect(source.p).toBe('2');
});
