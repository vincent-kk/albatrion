import { expect, it } from 'vitest';

import { settleEquations } from '../utils/graph/settleEquations';
import { makeSolveInput } from './makeSolveInput';

it('visits cached isolated components in the requested reverse order', () => {
  const input = {
    ...makeSolveInput(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '1' } },
          b: { type: 'number', controls: { derived: '2' } },
        },
      },
      { a: 0, b: 0 },
    ),
    canonicalBindings: { owner: {}, edits: new Map() },
  };
  const forward = settleEquations(input, false);
  const reverse = settleEquations(input, true);
  expect(forward.edges).toEqual([[], []]);
  expect(reverse.edges).toEqual(forward.edges);
  const forwardKeys = [...forward.computed.keys()];
  expect(forwardKeys).toHaveLength(2);
  expect([...reverse.computed.keys()]).toEqual(forwardKeys.reverse());
  expect(reverse.root.output).toEqual(forward.root.output);
});
