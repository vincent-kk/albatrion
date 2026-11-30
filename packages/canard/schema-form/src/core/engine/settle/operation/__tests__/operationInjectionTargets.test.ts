import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { operation as settle } from '../operation';
import { callerWrite } from '../../utils/writes/callerWrite';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareOperationReports } from '../../__tests__/fixtures/compareOperationReports';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('ends the operation without a commit when a handler writes a non-tuple to a virtual group', () => {
  const calls: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      left: { type: 'string' },
      right: { type: 'string' },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true ? { '/pair': null } : undefined,
        },
      },
      later: {
        type: 'boolean',
        controls: {
          derived: '../trigger',
          injectTo: (value: unknown) => {
            calls.push(value);
            return undefined;
          },
        },
      },
    },
    options: { virtual: { pair: { fields: ['left', 'right'] } } },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const compareOutput = (
    actual: ReturnType<typeof settle>,
    expected: ReturnType<typeof step>,
  ) => {
    if (actual.kind !== 'settled') throw Error('Expected a completed operation');
    expect(actual.published.output).toEqual(expected.readings.get('')?.output);
    compareOperationReports(actual, expected);
  };
  const load = { kind: 'load' as const, value: { left: 'l', right: 'r' } };
  const loaded = step(schema, undefined, load);
  compareOutput(settle(state, operationInput(load)), loaded);
  const trigger = { path: '/trigger', value: true };
  const code = (run: () => unknown): unknown => {
    try {
      run();
      return undefined;
    } catch (error) {
      return error instanceof Error && 'code' in error ? error.code : error;
    }
  };
  const baseline = state.baseline;
  const sources = [...state.sources.values()];
  calls.length = 0;
  expect(code(() => step(schema, loaded.state, trigger))).toBe(
    FormErrorCode.InvalidVirtualNodeValues,
  );
  const referenceCalls = calls.splice(0);
  expect(code(() => settle(state, operationInput(trigger)))).toBe(
    FormErrorCode.InvalidVirtualNodeValues,
  );
  expect(calls).toEqual(referenceCalls);
  expect(state.baseline).toBe(baseline);
  expect([...state.sources.values()]).toEqual(sources);
  const next = { path: '/left', value: 'x' };
  compareOutput(
    settle(state, operationInput(next)),
    step(schema, loaded.state, next),
  );
});

it.each(['load', 'write'] as const)(
  'refuses the complete handler return at its first undeclared destination during %s',
  (mode) => {
    const schema = {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          additionalProperties: true,
          properties: {
            source: {
              type: 'string',
              controls: {
                injectTo: (value: unknown) =>
                  value === 'fire'
                    ? [
                        ['../earlier', 'discarded'],
                        ['../absent', 'refused'],
                        ['../@', 'later refused'],
                        ['../later', 'discarded'],
                      ]
                    : undefined,
              },
            },
            earlier: { type: 'string' },
            later: { type: 'string' },
            independent: {
              type: 'string',
              controls: {
                derived: '../source',
                injectTo: (value: unknown) =>
                  value === 'fire' ? { '../accepted': 'other' } : undefined,
              },
            },
            accepted: { type: 'string' },
          },
        },
      },
    };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const loaded = settle(state, {
      kind: 'load',
      scope: 'mount',
      value: { box: { source: mode === 'load' ? 'fire' : 'ready' } },
      option: WriteOption.None,
    });
    const result =
      mode === 'load'
        ? loaded
        : settle(state, {
            kind: 'write',
            write: callerWrite(
              { path: ['box', 'source'] },
              'fire',
              WriteOption.None,
            ),
          });
    expect(result).toMatchObject({
      published: {
        output: {
          box: { source: 'fire', independent: 'fire', accepted: 'other' },
        },
      },
      reports: [
        {
          kind: 'declaration',
          evaluation: {
            error: {
              code: FormErrorCode.InjectTargetMissing,
              details: {
                path: '/box/absent',
                cause: '../absent',
                sourcePath: '/box/source',
              },
            },
          },
        },
      ],
    });
    expect(state.baseline.output).toEqual({
      box: { source: 'fire', independent: 'fire', accepted: 'other' },
    });
  },
);
