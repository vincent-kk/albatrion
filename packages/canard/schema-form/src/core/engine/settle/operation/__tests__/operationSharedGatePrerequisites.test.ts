import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('selects a shared reference gate under either admitting fragment', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      left: { type: 'boolean' },
      right: { type: 'boolean' },
      ready: { type: 'boolean' },
      value: { type: 'string' },
    },
    allOf: [
      { controls: { active: './left' }, $ref: '#/$defs/overlay' },
      { controls: { active: './right' }, $ref: '#/$defs/overlay' },
    ],
    $defs: {
      overlay: {
        controls: { active: './ready' },
        properties: { value: { minLength: 3 } },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const operations: Settlement[] = [
    {
      kind: 'load',
      value: { left: false, right: true, ready: true, value: 'v' },
    },
    { path: '/right', value: false },
    { path: '/left', value: true },
    { path: '/ready', value: false },
  ];
  let previous: State | undefined;
  for (const [index, op] of operations.entries()) {
    const reference = step(schema, previous, op);
    const result = settle(state, operationInput(op));
    if (result.kind !== 'settled')
      throw new Error('Expected completed operation');
    const field = [...result.published.fields.values()].find(
      ({ context }) => context.dataPath === '/value',
    );
    const expected =
      reference.state.committedCallbacks?.schemas.get('/value')?.jsonSchema;
    const actual = field?.context.jsonSchema;
    expect(typeof expected === 'object' && expected.minLength).toEqual(
      [3, undefined, 3, undefined][index],
    );
    expect(typeof actual === 'object' && actual.minLength).toEqual(
      [3, undefined, 3, undefined][index],
    );
    previous = reference.state;
  }
});
