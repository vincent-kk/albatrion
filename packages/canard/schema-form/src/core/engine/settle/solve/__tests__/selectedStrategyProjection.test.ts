import { expect, it, vi } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { BlueprintSchema } from '../../../blueprint';
import { solve } from '../solve';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { LayoutRegisters } from '../utils/graph/settleLayout/registers/LayoutRegisters';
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
      ...makeSolveInput(schema, { close, p: { x: '2' } }, {}),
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

it('opens an initially opaque row in both dependency-compatible orders', () => {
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
    ...makeSolveInput(schema, { open: true, p: { x: '2' } }, {}),
    context: { check },
  };
  const expressions = new Map(
    input.blueprint.expressions.map((expression) => [
      expression.schemaPath,
      expression,
    ]),
  );
  const read = (reverseIndependent: boolean) =>
    settleLayout(
      {
        input,
        expressions,
        arrayPositions: new Map(),
        recursivePositions: new Map(),
        decisions: new LayoutRegisters(),
        computed: new LayoutRegisters(),
        tupleEvaluations: new Map(),
      },
      new Map(),
      reverseIndependent,
    );
  const forward = read(false);
  expect(forward.root.output).toEqual({ open: true, p: { x: 2 } });
  const reverse = read(true);
  expect(reverse).toEqual(forward);
  expect(reverse.root.effective.schema).toBe(forward.root.effective.schema);
  expect(check).toHaveBeenCalledTimes(2);
});

it('publishes a branch when an earlier selected vote vetoes an unchanged terminal hint', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      p: {
        type: 'object',
        properties: { x: { type: 'number' } },
        allOf: [
          { controls: { active: '../open' }, options: { terminal: false } },
          { options: { terminal: true } },
        ],
      },
    },
  } satisfies BlueprintSchema;
  const value = { open: true, p: { x: '2' } };
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('/p')?.strategy).toBe('branch');
  expect(reference.readings.get('')?.output).toEqual({
    open: true,
    p: { x: 2 },
  });

  const result = solve(makeSolveInput(schema, value));
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a solution');
  expect(
    [...result.view.fields.values()].find(
      ({ context }) => context.dataPath === '/p',
    )?.strategy,
  ).toBe('branch');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
});
