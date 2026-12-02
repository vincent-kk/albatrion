import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/**
 * Declare a recursive property through the base shape or through its gated fragment.
 * @param active - The fragment's condition on the parent object
 * @param hasBase - Whether the base shape already declares the property
 * @returns A self-referential object schema
 */
function recursiveSchema(active: string, hasBase = true) {
  const next = { $ref: '#/$defs/node' };
  return {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: { kind: { type: 'string' }, ...(hasBase && { next }) },
        allOf: [
          {
            controls: { active },
            properties: { next: hasBase ? { maxProperties: 1 } : next },
          },
        ],
      },
    },
  };
}

/** Operation settings for the independent settlements. */
const options = { disableAutomaticWrites: false, unsetOnInactive: false };

it('a facet-only overlay on a recursive base field demands no materialization', () => {
  const schema = recursiveSchema('@.on');
  const load: Settlement = { kind: 'load', value: {}, context: { on: true } };
  const reference = step(schema, undefined, load);
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('')?.output).toEqual({});

  const state = createSettlementState(blueprint(schema), options);
  const result = settle(state, operationInput(load));
  expect(result).toMatchObject({
    checkpoint: 'final',
    reports: [],
    published: { output: reference.readings.get('')?.output },
  });
});

it('restores the load snapshot after selecting a facet-only recursive overlay', () => {
  const schema = recursiveSchema("./kind !== 'strict'");
  const load: Settlement = { kind: 'load', value: { kind: 'strict' } };
  const write: Settlement = { path: '/kind', value: 'loose' };
  const reset: Settlement = { kind: 'reset', path: '' };
  const initial = step(schema, undefined, load);
  const changed = step(schema, initial.state, write);
  const reference = step(schema, changed.state, reset);
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('/kind')?.value).toBe('strict');

  const state = createSettlementState(blueprint(schema), options);
  settle(state, operationInput(load));
  settle(state, operationInput(write));
  const result = settle(state, operationInput(reset));
  expect(result).toMatchObject({
    published: { output: reference.readings.get('')?.output },
  });
});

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

it('does not charge an active property setting in a fragment when the base admits the recursive place', () => {
  const schema = {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          next: { $ref: '#/$defs/node' },
        },
        allOf: [
          {
            properties: {
              next: { controls: { active: '@.on' }, maxProperties: 1 },
            },
          },
        ],
      },
    },
  };
  const load: Settlement = { kind: 'load', value: {}, context: { on: true } };
  const reference = step(schema, undefined, load);
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('')?.output).toEqual({});

  const state = createSettlementState(blueprint(schema), options);
  expect(settle(state, operationInput(load))).toMatchObject({
    checkpoint: 'final',
    reports: [],
    published: { output: reference.readings.get('')?.output },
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
