import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { step } from '../step-reference/step';
import type { Schema } from '../step-reference/types';
import { spySettlement } from './engine/spySettlement';
import { readReferenceDiagnostics } from './reference/readReferenceDiagnostics';
import { runForm } from './runForm';

describe('declaration observations', () => {
  it('preserves a refused injection address across batch members', () => {
    const schema: Schema = {
      type: 'object',
      properties: {
        s: {
          type: 'number',
          controls: {
            inject: (value: unknown) =>
              value === 0 ? {} : { ['/absent' + String(value) + '/@']: 1 },
          },
        },
      },
    };
    const spies = spySettlement();
    try {
      const observed = runForm(
        {
          name: 'two different refused addresses',
          schema,
          data: { s: 0 },
          operations: [
            {
              kind: 'batch',
              writes: [
                { path: '/s', value: 1 },
                { path: '/s', value: 2 },
              ],
            },
          ],
        },
        spies,
      );
      expect(observed.differences).toStrictEqual([]);
    } finally {
      spies.restore();
    }
  });

  it('distinguishes a throwing if guard from a throwing active expression', () => {
    const schema: Schema = {
      type: 'object',
      if: {},
      then: { properties: { x: { type: 'number' } } },
      properties: {
        y: {
          type: 'number',
          controls: { active: '{ throw new Error("active"); }' },
        },
      },
    };
    const result = step(
      schema,
      undefined,
      { kind: 'load', value: {} },
      {
        conditionProvider: () => () => {
          throw Error('guard');
        },
      },
    );
    expect(readReferenceDiagnostics([{ result }])).toStrictEqual([
      {
        kind: FormErrorCode.ExpressionThrew,
        members: [{ path: '/y', schemaPath: '#/properties/y/controls/active' }],
      },
      {
        kind: FormErrorCode.GuardFailed,
        members: [{ path: '', schemaPath: '#/if' }],
      },
    ]);
  });
});
