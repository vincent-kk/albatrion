import { expect, it } from 'vitest';

import { generateForm } from './generateForm';
import { play } from './play';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';
import { step } from './step';
import type { HandlerContext, Schema, State, Switches } from './types';

/**
 * Read the whole state, including the last readings retained for failure recovery.
 * @param schema - Ordered declarations and their options.
 * @param switches - Execution policy supplied by the caller.
 * @param state - Effective persistent input to the next operation.
 * @returns Observable whole state before the next operation.
 */
function wholeState(schema: Schema, switches: Switches, state: State) {
  return {
    schema,
    switches,
    context: state.failedReadings
      ? { requested: state.context, committed: state.committedCallbacks?.context }
      : state.context,
    load: state.loadSnapshot,
    arrayOrigins: state.arrayOrigins,
    sources: state.sources,
    memory: { ...state.memory, failedReadings: state.failedReadings },
    commit: state.committed,
    callbackSchemas: state.committedCallbacks?.schemas,
    nextInstance: state.nextInstance,
  };
}

it.each([
  0, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375,
])(
  'replays equal whole states for forms beginning at %i',
  (start) => {
    const seeds = selectGeneratedSeeds(start, Math.min(start + 25, 380), (seed) => [
      ...generateForm(seed).features,
      seed % 2 === 1 ? 'undecided gates start live' : 'undecided gates start inactive',
    ]);
    for (const seed of seeds) {
      const { schema, operations } = generateForm(seed);
      const otherSchema = { ...schema };
      const switches = { undecidedDirectStartsLive: seed % 2 === 1 };
      const otherSwitches = { ...switches };
      let left: State | undefined;
      let right = step(
        otherSchema,
        undefined,
        {
          kind: 'load',
          value: {},
          context: { prior: seed + 1 },
        },
        otherSwitches,
      ).state;
      for (const [index, { operation }] of operations.entries()) {
        const message = 'form ' + seed + ', operation ' + index;
        if (left)
          expect(wholeState(schema, switches, left), message).toEqual(
            wholeState(otherSchema, otherSwitches, right),
          );
        const input =
          'kind' in operation && operation.kind === 'load'
            ? { ...operation, context: { epoch: seed } }
            : operation;
        const result = step(schema, left, input, switches);
        const replay = step(
          otherSchema,
          structuredClone(right),
          structuredClone(input),
          otherSwitches,
        );
        expect(replay, message).toEqual(result);
        left = result.state;
        right = replay.state;
      }
    }
  },
);

it('equal current values and sources still reset to their respective last loads', () => {
  const schema = { properties: { v: { type: 'number' } } };
  const left = play(schema, { v: 1 }, { path: '/v', value: 3 });
  const right = play(schema, { v: 2 }, { path: '/v', value: 3 });
  expect(left.readings.get('/v')?.output).toBe(3);
  expect(right.readings).toEqual(left.readings);
  const { load: leftLoad, ...leftRest } = wholeState(schema, {}, left.state);
  const { load: rightLoad, ...rightRest } = wholeState(schema, {}, right.state);
  expect(leftRest).toEqual(rightRest);
  expect(leftLoad).toEqual({ v: 1 });
  expect(rightLoad).toEqual({ v: 2 });
  const reset = { kind: 'reset', path: '/v' } satisfies Parameters<
    typeof step
  >[2];
  expect(step(schema, left.state, reset).readings.get('/v')?.output).toBe(1);
  expect(step(schema, right.state, reset).readings.get('/v')?.output).toBe(2);
});

it('a handler reads the current context when its field appears', () => {
  const schema = {
    properties: {
      on: { type: 'boolean' },
      w: {
        controls: {
          active: '../on === true',
          injectTo: (_value: unknown, ctx: HandlerContext) => ({
            '/out': ctx.context.k,
          }),
        },
      },
      out: {},
    },
  };
  const left = step(schema, undefined, {
    kind: 'load',
    value: { on: false },
    context: { k: 1 },
  });
  const right = step(schema, undefined, {
    kind: 'load',
    value: { on: false },
    context: { k: 2 },
  });
  const { context: leftContext, ...leftRest } = wholeState(
    schema,
    {},
    left.state,
  );
  const { context: rightContext, ...rightRest } = wholeState(
    schema,
    {},
    right.state,
  );
  expect(leftRest).toEqual(rightRest);
  expect(leftContext).toEqual({ k: 1 });
  expect(rightContext).toEqual({ k: 2 });
  const open = { path: '/on', value: true };
  expect(step(schema, left.state, open).readings.get('/out')?.output).toBe(1);
  expect(step(schema, right.state, open).readings.get('/out')?.output).toBe(2);
});
