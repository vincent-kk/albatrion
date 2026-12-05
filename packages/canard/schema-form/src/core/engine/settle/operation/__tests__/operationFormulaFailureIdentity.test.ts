import { it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** An ordinary field whose formula throws when its source is bad. */
const ordinary: Schema = {
  type: 'object',
  properties: {
    src: { type: 'string' },
    a: {
      type: 'string',
      controls: {
        derived: '../src === "bad" ? (() => { throw new Error("x") })() : ../src',
      },
    },
  },
};

/** A group formula with the same failure and two derived members. */
const group: Schema = {
  type: 'object',
  properties: {
    src: { type: 'string' },
    a: { type: 'string' },
    b: { type: 'string' },
  },
  options: {
    virtual: {
      group: {
        fields: ['a', 'b'],
        controls: {
          derived:
            '../src === "bad" ? (() => { throw new Error("x") })() : [ ../src , ../src ]',
        },
      },
    },
  },
};

it.each([
  ['ordinary field', 'bad', ordinary],
  ['ordinary field', 'ok', ordinary],
  ['group members', 'bad', group],
  ['group members', 'ok', group],
] as const)(
  'matches the reference formula identity for %s loaded with %s',
  (_, initialSource, schema) => {
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations: Settlement[] = [
      { kind: 'load', value: { src: initialSource } },
      { path: '/src', value: 'recovered' },
      { path: '/src', value: 'bad' },
    ];
    let before: State | undefined;
    for (const operation of operations) {
      const reference = step(schema, before, operation);
      compareSettlementReading(
        state,
        settle(state, operationInput(operation)),
        reference,
      );
      before = reference.state;
    }
  },
);
