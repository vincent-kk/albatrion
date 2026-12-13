import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Settlement } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { recursiveSchema, options } from './fixtures/recursiveAdmission.setup';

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
