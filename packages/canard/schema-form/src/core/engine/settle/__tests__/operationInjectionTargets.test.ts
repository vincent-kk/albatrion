import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { settle } from '../settle';
import { callerWrite } from '../utils/operation/callerWrite';
import { createSettlementState } from '../utils/operation/createSettlementState';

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
    const state = createSettlementState(
      blueprint(schema, { bindUnionChildren: true, deferRecursiveShape: true }),
      { disableAutomaticWrites: false, unsetOnInactive: false },
    );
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
