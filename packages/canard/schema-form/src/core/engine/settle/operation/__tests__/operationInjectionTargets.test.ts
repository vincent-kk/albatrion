import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareOperationReports } from '../../__tests__/fixtures/compareOperationReports';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('refuses only a handler’s non-tuple write to a virtual group and commits the operation like the reference', () => {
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
    if (actual.kind !== 'settled')
      throw Error('Expected a completed operation');
    expect(actual.published.output).toEqual(expected.readings.get('')?.output);
    compareOperationReports(actual, expected);
  };
  const load = { kind: 'load' as const, value: { left: 'l', right: 'r' } };
  const loaded = step(schema, undefined, load);
  compareOutput(settle(state, operationInput(load)), loaded);
  const trigger = { path: '/trigger', value: true };
  calls.length = 0;
  const triggered = step(schema, loaded.state, trigger);
  const referenceCalls = calls.splice(0);
  expect(triggered.readings.get('')?.output).toEqual({
    left: 'l',
    right: 'r',
    trigger: true,
    later: true,
  });
  expect(triggered.failures).toEqual([
    expect.objectContaining({
      code: FormErrorCode.InvalidVirtualNodeValues,
      path: '/pair',
    }),
  ]);
  compareOutput(settle(state, operationInput(trigger)), triggered);
  expect(calls).toEqual(referenceCalls);
  const next = { path: '/left', value: 'x' };
  compareOutput(
    settle(state, operationInput(next)),
    step(schema, triggered.state, next),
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
      value: copyCallerInput(
        { box: { source: mode === 'load' ? 'fire' : 'ready' } },
        state.blueprint.root,
      ),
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
