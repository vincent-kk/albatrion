import { expect, it } from 'vitest';

import { settleEquations } from '../utils/graph/settleEquations';
import { selectNamedBindingChildren } from '../utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings/selectNamedBindingChildren';
import { makeSolveInput } from './makeSolveInput';

it.each(['', '/missing'])(
  'keeps all binding branches for the unresolved read %j',
  (read) => {
    const { root } = settleEquations(
      makeSolveInput(
        {
          type: 'object',
          properties: {
            a: { type: 'number' },
            b: { type: 'number' },
          },
        },
        { a: 1, b: 2 },
      ),
      false,
    );
    expect(root.children).toHaveLength(2);
    expect(selectNamedBindingChildren(root, [read])).toBe(root.children);
  },
);
