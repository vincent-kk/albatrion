import { expect, it } from 'vitest';

import { settleEquations } from '../utils/graph/settleEquations';
import { readLoopBindings } from '../utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings';
import { makeSolveInput } from './makeSolveInput';

it.each(['root', 'descendant'])(
  'includes alternate bindings at a closing %s in loop evidence',
  (location) => {
    const { root, equations } = settleEquations(
      makeSolveInput(
        {
          type: 'object',
          properties: {
            host: {
              type: 'object',
              properties: { member: { type: 'number', controls: { derived: '1' } } },
            },
          },
        },
        { host: { member: 0 } },
      ),
      false,
    );
    const host = root.children[0];
    const equation = equations[0];
    if (!host || !equation) throw new Error('Expected the nested bound member');
    const withAlternate = location === 'root'
      ? { ...root, isClosing: true as const, children: [], equationChildren: root.children }
      : {
          ...root,
          children: [{ ...host, isClosing: true as const, children: [], equationChildren: host.children }],
        };
    expect(readLoopBindings(withAlternate, equation, [''])).toEqual(
      expect.arrayContaining([expect.arrayContaining(['/host/member'])]),
    );
  },
);
