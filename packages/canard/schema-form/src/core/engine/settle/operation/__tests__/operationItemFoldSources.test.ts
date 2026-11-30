import { it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Result, Value } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { callerWrite } from '../../utils/writes/callerWrite';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** A hidden list whose positions select a string fold or a number fold by `numeric`. */
const hiddenFolds = {
  type: 'object',
  properties: {
    open: { type: 'boolean' },
    numeric: { type: 'boolean' },
    list: {
      type: 'array',
      controls: { active: '../open' },
      allOf: [
        { controls: { active: '!../numeric' }, items: { type: 'string' } },
        { controls: { active: '../numeric' }, items: { type: 'number' } },
      ],
    },
  },
};

/** One caller step: a write to a top-level field or an insertion into `list`. */
type Edit =
  | readonly ['open' | 'numeric', boolean]
  | readonly ['insert', number, Value];

/**
 * Load the same value into the engine and the reference, then compare every step.
 * @param value - Loaded form value
 * @param edits - Caller steps in order
 */
const compareHistory = (value: Value, edits: readonly Edit[]) => {
  const state = createSettlementState(blueprint(hiddenFolds), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference: Result = step(hiddenFolds, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    }),
    reference,
  );
  for (const edit of edits) {
    if (edit[0] === 'insert') {
      const [, index, inserted] = edit;
      reference = step(hiddenFolds, reference.state, {
        kind: 'insert',
        path: '/list',
        index,
        value: inserted,
      });
      compareSettlementReading(
        state,
        settle(state, {
          kind: 'array',
          target: { path: ['list'] },
          operation: { kind: 'insert', index, value: inserted },
          option: WriteOption.None,
        }),
        reference,
      );
      continue;
    }
    const [name, written] = edit;
    reference = step(hiddenFolds, reference.state, {
      path: '/' + name,
      value: written,
    });
    compareSettlementReading(
      state,
      settle(state, {
        kind: 'write',
        write: callerWrite({ path: [name] }, written, WriteOption.None),
      }),
      reference,
    );
  }
};

it('enters a fold without a retained source empty and resumes the other fold on switch-back', () =>
  compareHistory({ open: true, numeric: false, list: ['A'] }, [
    ['open', false],
    ['numeric', true],
    ['open', true],
    ['numeric', false],
  ]));

it('gives the fold that enters a hidden position the value inserted there', () =>
  compareHistory({ open: true, numeric: true, list: [5, 7] }, [
    ['open', false],
    ['open', true],
    ['insert', 0, 20],
    ['numeric', false],
    ['numeric', true],
  ]));
