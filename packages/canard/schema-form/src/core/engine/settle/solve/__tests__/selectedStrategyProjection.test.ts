import { expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../../blueprint';
import { solve } from '../solve';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { settleLayout } from '../utils/graph/settleLayout';
import { makeSolveInput } from './makeSolveInput';

it.each([false, true])(
  'orders a terminal vote before child conditions (close: %s)',
  (close) => {
    const schema = {
      type: 'object',
      properties: {
        close: { type: 'boolean' },
        p: {
          type: 'object',
          properties: {
            x: { type: 'number', controls: { active: '@.check()' } },
          },
          allOf: [
            { controls: { active: '../close' }, options: { terminal: true } },
          ],
        },
      },
    } satisfies BlueprintSchema;
    const check = vi.fn(() => true);
    const input = {
      ...makeSolveInput(
        schema,
        { close, p: { x: '2' } },
        {
          useSelectedStrategy: true,
        },
      ),
      context: { check },
    };
    const forward = solve(input);
    expect(forward.kind).toBe('solved');
    expect(calculateSolution(input, true)).toEqual(forward);
    if (forward.kind !== 'solved') throw new Error('Expected a solution');
    expect(forward.view.output).toEqual({ close, p: { x: close ? '2' : 2 } });
    expect(check).toHaveBeenCalledTimes(close ? 0 : 2);
  },
);

it('opens an initially opaque row with the same readings with and without a vote memo', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      p: {
        type: 'object',
        options: { terminal: true },
        properties: {
          x: { type: 'number', controls: { active: '@.check()' } },
        },
        allOf: [
          { controls: { active: '../open' }, options: { terminal: false } },
        ],
      },
    },
  } satisfies BlueprintSchema;
  const check = vi.fn(() => true);
  const input = {
    ...makeSolveInput(
      schema,
      { open: true, p: { x: '2' } },
      {
        useSelectedStrategy: true,
      },
    ),
    context: { check },
  };
  const expressions = new Map(
    input.blueprint.expressions.map((expression) => [
      expression.schemaPath,
      expression,
    ]),
  );
  const read = (memoize: boolean) =>
    settleLayout(
      {
        input,
        expressions,
        schemaMemo: new WeakMap(),
        ...(memoize && { strategyMemo: new WeakMap() }),
        arrayPositions: new Map(),
        recursivePositions: new Map(),
        decisions: new Map(),
        computed: new Map(),
        tupleEvaluations: new Map(),
      },
      new Map(),
      false,
    );
  const uncached = read(false);
  expect(uncached.root.output).toEqual({ open: true, p: { x: 2 } });
  expect(read(true)).toEqual(uncached);
  expect(check).toHaveBeenCalledTimes(2);
});
