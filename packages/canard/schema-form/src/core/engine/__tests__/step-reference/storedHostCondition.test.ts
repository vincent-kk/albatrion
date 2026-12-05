import { expect, it } from 'vitest';

import { ajvConditionProvider } from './ajvConditionProvider';
import { copyState } from './copyState';
import { expected, histories } from './fixtures/storedHostHistories';
import { keptSource } from './keptSource';
import { step } from './step';
import type { Operation, Result, State, Value } from './types';

it.each(Object.entries(histories))(
  '%s reads eligible stored addresses and reloads the working sources',
  (id, journeys) => {
    for (const seed of [0, 41]) {
      for (const [index, journey] of journeys.entries()) {
        const { schema, operations, checkpoint, hosts = ['/p'] } = journey;
        const expectedHistory = expected[id][index];
        const provider = ajvConditionProvider();
        const calls: Value[] = [];
        const switches = {
          conditionProvider: (condition: Value) => {
            const predicate = provider(condition);
            return (
              predicate &&
              ((view: Value) => {
                calls.push(view);
                return predicate(view);
              })
            );
          },
        };
        const observe = (result: Result) => ({
          types: hosts.map((host) =>
            result.readings.get(host)?.types.join('|'),
          ),
          output: result.readings.get('')?.output,
        });
        let saved: State | undefined;
        let savedInputs: readonly Value[] | undefined;
        let result: Result | undefined;
        let previousInputs: readonly Value[] | undefined;
        const advance = (operation: Operation, previous = result?.state) => {
          calls.length = 0;
          const next = step(schema, previous, operation, switches, seed);
          expect(next.error).toBeUndefined();
          return next;
        };
        const assertBoundary = (next: Result, boundary: number) => {
          expect(observe(next).types).toEqual(expectedHistory.types[boundary]);
          if (calls.length > 0) previousInputs = calls.slice(-hosts.length);
          expect(previousInputs).toStrictEqual(
            hosts.map(() => expectedHistory.inputs[boundary]),
          );
        };
        for (const [boundary, operation] of operations.entries()) {
          result = advance(operation);
          assertBoundary(result, boundary);
          if (boundary === checkpoint) {
            saved = copyState(result.state);
            savedInputs = previousInputs;
          }
          if (journey.cannotHold)
            expect(result.readings.get(journey.cannotHold)?.isLive).not.toBe(
              true,
            );
        }
        if (saved) {
          expect(result?.readings.get('')?.output).toEqual({
            p: { a: 'd', b: 'b' },
            sw: true,
          });
          previousInputs = savedInputs;
          result = advance({ kind: 'context', value: { replay: true } }, saved);
          assertBoundary(result, operations.length);
        }
        expect(result).toBeDefined();
        const latest = result!;
        const reload = (value: Value) => {
          calls.length = 0;
          return step(
            schema,
            undefined,
            { kind: 'load', value, context: latest.state.context },
            switches,
            seed,
          );
        };
        expect(observe(reload(keptSource(latest.state.sources, true)))).toEqual(
          observe(latest),
        );
        expect(calls.slice(-hosts.length)).toStrictEqual(
          hosts.map(() => expectedHistory.inputs.at(-1)),
        );
        if (id === 'saved') {
          expect(latest.readings.get('')?.output).toEqual({
            p: { keep: 'x', a: 'v' },
          });
          const loaded = reload(latest.readings.get('')?.output);
          for (const result of [latest, loaded]) {
            const schema = result.state.committedCallbacks?.schemas.get('/p')?.jsonSchema;
            expect(typeof schema === 'object' && schema.title).toBe('Off');
          }
          expect(observe(loaded)).toEqual(observe(latest));
          expect(calls.at(-1)).toEqual({ keep: 'x' });
        }
        if (id === 'H10')
          expect(latest.readings.get('/p')?.strategy).toBe('terminal');
      }
    }
  },
);
