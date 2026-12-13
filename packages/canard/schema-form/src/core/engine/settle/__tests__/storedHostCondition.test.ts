import { expect, it } from 'vitest';

import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import {
  expected,
  histories,
} from '../../__tests__/step-reference/fixtures/storedHostHistories';
import type { Operation, Schema } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { createSettlementState, operation } from '../operation';
import type { SettlementState } from '../types/settlementState';
import { readInstalledSource } from '../utils/sources/readInstalledSource';
import { readSourceAt } from '../utils/sources/readSourceAt';
import { callerWrite } from '../utils/writes/callerWrite';
import { copyCallerInput } from '../utils/writes/copyCallerInput';

it.each(Object.entries(histories))(
  '%s settles and reloads by reading eligible stored addresses',
  (id, journeys) => {
    for (const [index, journey] of journeys.entries()) {
      const { schema, operations, checkpoint, hosts = ['/p'] } = journey;
      const expectedHistory = expected[id][index];
      const calls: unknown[] = [];
      const start = () => createHistoryState(schema, calls);
      let state = start();
      let saved: SettlementState | undefined;
      let savedInputs: readonly unknown[] | undefined;
      let previousInputs: readonly unknown[] | undefined;
      const observe = (current: SettlementState) => {
        const fields = [...current.baseline.fields.values()];
        return {
          types: hosts.map((host) =>
            fields
              .find(({ context }) => context.dataPath === host)
              ?.types.join('|'),
          ),
          output: current.baseline.output,
        };
      };
      const assertBoundary = (boundary: number) => {
        expect(observe(state).types).toEqual(expectedHistory.types[boundary]);
        if (calls.length > 0) previousInputs = calls.slice(-hosts.length);
        expect(previousInputs).toStrictEqual(
          hosts.map(() => expectedHistory.inputs[boundary]),
        );
      };
      for (const [boundary, input] of operations.entries()) {
        calls.length = 0;
        applyHistoryOperation(state, input);
        assertBoundary(boundary);
        if (boundary === checkpoint) {
          saved = {
            ...state,
            sources: new Map(state.sources),
            memory: new Map(state.memory),
            retired: new Map(state.retired),
          };
          savedInputs = previousInputs;
        }
        if (journey.cannotHold)
          expect(
            [...state.baseline.fields.values()].some(
              ({ context }) => context.dataPath === journey.cannotHold,
            ),
          ).toBe(false);
      }
      if (saved) {
        expect(state.baseline.output).toEqual({
          p: { a: 'd', b: 'b' },
          sw: true,
        });
        state = saved;
        previousInputs = savedInputs;
        calls.length = 0;
        operation(state, {
          kind: 'context',
          context: { replay: true },
          option: WriteOption.None,
        });
        assertBoundary(operations.length);
      }
      const template = state.blueprint.root;
      const source = readSourceAt(state.sources, template, []);
      const reload = (value: unknown) => {
        calls.length = 0;
        const fresh = start();
        fresh.context = state.context;
        applyHistoryOperation(fresh, { kind: 'load', value });
        expect(observe(fresh)).toStrictEqual(observe(state));
        expect(calls.slice(-hosts.length)).toStrictEqual(
          hosts.map(() => expectedHistory.inputs.at(-1)),
        );
        return fresh;
      };
      reload(readInstalledSource(state.sources, template, source));
      if (id === 'saved') {
        expect(state.baseline.output).toEqual({ p: { keep: 'x', a: 'v' } });
        const fresh = reload(state.baseline.output);
        for (const current of [state, fresh]) {
          const host = [...current.baseline.fields.values()].find(
            ({ context }) => context.dataPath === '/p',
          );
          const schema = host?.context.jsonSchema;
          expect(typeof schema === 'object' && schema.title).toBe('Off');
        }
      }
      if (id === 'H10') {
        const host = [...state.baseline.fields.values()].find(
          ({ context }) => context.dataPath === '/p',
        );
        expect(host?.strategy).toBe('terminal');
      }
    }
  },
);

/**
 * Create an operation state with the test's pure JSON Schema guard and input recorder.
 * @param schema - Authored history schema.
 * @param calls - Receives the views passed to the compiled guards.
 * @returns An unmounted engine state.
 */
function createHistoryState(schema: Schema, calls: unknown[]): SettlementState {
  const provider = ajvConditionProvider();
  return createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
    predicate(condition, value) {
      calls.push(value);
      return provider(condition)?.(value);
    },
  });
}

/**
 * Execute a load or a caller write through settlement's own operation entry.
 * @param state - Installed state retained by the history.
 * @param input - One load or caller write in the fixture.
 */
function applyHistoryOperation(state: SettlementState, input: Operation): void {
  if ('kind' in input && input.kind !== 'load')
    throw new Error('Expected a load or write');
  const value = copyCallerInput(input.value, state.blueprint.root);
  const outcome =
    'kind' in input
      ? operation(state, {
          kind: 'load',
          scope: 'mount',
          value,
          option: WriteOption.None,
        })
      : operation(state, {
          kind: 'write',
          write: callerWrite(
            {
              path: input.path
                .slice(1)
                .split('/')
                .map((key) => (/^\d+$/.test(key) ? Number(key) : key)),
            },
            value,
            input.merge ? WriteOption.Merge : WriteOption.None,
          ),
        });
  expect(outcome.kind).toBe('settled');
  expect(state.diagnostic).toBeUndefined();
}
