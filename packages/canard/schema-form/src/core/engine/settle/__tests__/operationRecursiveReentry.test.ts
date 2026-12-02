import { describe, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { Result, Schema } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { createSettlementState, operation as settle } from '../operation';
import type { ModelValue } from '../types/modelData';
import type { SettlementState } from '../types/settlementState';
import { callerWrite } from '../utils/writes/callerWrite';
import { copyCallerInput } from '../utils/writes/copyCallerInput';
import { compareSettlementReading } from './fixtures/compareSettlementReading';

/** A recursive branch behind a gate, whose recursive property is cut by its own gate. */
const schema: Schema = {
  type: 'object',
  $defs: {
    node: {
      type: ['object', 'null'],
      properties: {
        more: { type: 'boolean' },
        next: {
          $ref: '#/$defs/node',
          controls: { active: '../more === true' },
        },
      },
    },
  },
  properties: {
    open: { type: 'boolean' },
    tree: { $ref: '#/$defs/node', controls: { active: '../open === true' } },
  },
};

/**
 * Load the form in the engine and the reference, comparing the two readings.
 * @param value - Loaded data
 * @returns The engine store and the reference result to continue from
 */
const load = (value: ModelValue): [SettlementState, Result] => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const reference = step(schema, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    }),
    reference,
  );
  return [state, reference];
};

/**
 * Write one caller value to both interpreters and compare their readings.
 * @param state - Engine store after the previous operation
 * @param previous - Reference result after the previous operation
 * @param path - Written field path
 * @param value - Written value
 * @returns The reference result after this write
 */
const write = (
  state: SettlementState,
  previous: Result,
  path: string[],
  value: ModelValue,
): Result => {
  const reference = step(schema, previous.state, {
    path: '/' + path.join('/'),
    value,
  });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'write',
      write: callerWrite({ path }, copyCallerInput(value), WriteOption.None),
    }),
    reference,
  );
  return reference;
};

describe('a gated recursive branch that leaves and returns', () => {
  it('opens a closed recursive branch with the readings of the reference', () => {
    const [state, loaded] = load({ open: false, tree: {} });
    const opened = write(state, loaded, ['open'], true);
    write(state, opened, ['tree', 'more'], true);
  });

  it('reopens an expanded recursive branch with the readings of the reference', () => {
    const [state, loaded] = load({
      open: true,
      tree: { more: true, next: { more: true, next: {} } },
    });
    const closed = write(state, loaded, ['open'], false);
    const reopened = write(state, closed, ['open'], true);
    write(state, reopened, ['tree', 'next', 'next', 'more'], true);
  });
});
