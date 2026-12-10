import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { recursiveSchema, options } from './fixtures/recursiveAdmission.setup';

it.each([
  { ancestor: false, sibling: false },
  { ancestor: true, sibling: false },
  { ancestor: false, sibling: true },
])(
  'charges a recursive fields gate with ancestor and sibling settings %j',
  ({ ancestor, sibling }) => {
    const schema = {
      ...(ancestor
        ? {
            type: 'object',
            properties: { tree: { $ref: '#/$defs/node' } },
            controls: { active: '@.ancestor' },
          }
        : { $ref: '#/$defs/node' }),
      $defs: {
        node: {
          type: 'object',
          properties: {
            next: { $ref: '#/$defs/node' },
            ...(sibling && { label: { type: 'string' } }),
          },
          controls: {
            fields: [
              {
                targets: sibling ? ['label', 'next'] : ['next'],
                controls: { active: '@.on' },
              },
            ],
          },
        },
      },
    };
    const schemaPath = '#/$defs/node/controls/fields/0/controls/active';
    for (const on of [false, true]) {
      const load: Settlement = {
        kind: 'load',
        value: {},
        context: { on, ancestor: true },
      };
      const reference = step(schema, undefined, load);
      const result = settle(
        createSettlementState(blueprint(schema), options),
        operationInput(load),
      );
      if (on) {
        expect(reference.error).toMatchObject({
          kind: 'materialize',
          members: [{ schemaPath }],
        });
        expect(result).toMatchObject({
          checkpoint: 'callerOnly',
          reports: [
            {
              kind: 'budget',
              phase: 'materialize',
              participants: [
                { schemaPath: reference.error?.members[0].schemaPath },
              ],
            },
          ],
        });
      } else {
        expect(reference.error).toBeUndefined();
        expect(reference.readings.get('')?.output).toEqual({});
        expect(result).toMatchObject({
          checkpoint: 'final',
          reports: [],
          published: { output: reference.readings.get('')?.output },
        });
      }
    }
  },
);

it('charges a gated fragment that itself declares the recursive place', () => {
  const schema = recursiveSchema('@.on', false);
  const load: Settlement = { kind: 'load', value: {}, context: { on: true } };
  const reference = step(schema, undefined, load);
  expect(reference.error?.kind).toBe('materialize');

  const state = createSettlementState(blueprint(schema), options);
  const result = settle(state, operationInput(load));
  expect(result).toMatchObject({
    checkpoint: 'callerOnly',
    reports: [
      {
        kind: 'budget',
        phase: 'materialize',
        participants: [{ schemaPath: reference.error?.members[0].schemaPath }],
      },
    ],
  });
});

it('charges the active base property beside an ungated recursive settings fragment', () => {
  const schema = {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          next: { $ref: '#/$defs/node', controls: { active: '@.on' } },
        },
        allOf: [{ properties: { next: { maxProperties: 1 } } }],
      },
    },
  };
  const load: Settlement = { kind: 'load', value: {}, context: { on: true } };
  const reference = step(schema, undefined, load);
  expect(reference.error?.kind).toBe('materialize');
  expect(reference.error?.members[0].schemaPath).toBe(
    '#/$defs/node/properties/next/controls/active',
  );

  const state = createSettlementState(blueprint(schema), options);
  expect(settle(state, operationInput(load))).toMatchObject({
    checkpoint: 'callerOnly',
    reports: [
      {
        kind: 'budget',
        phase: 'materialize',
        participants: [{ schemaPath: reference.error?.members[0].schemaPath }],
      },
    ],
  });
});
