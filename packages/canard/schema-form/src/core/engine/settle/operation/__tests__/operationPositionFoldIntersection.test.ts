import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Result,
  Schema,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import type { FieldPath } from '../../types/address';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** Replay a load and each caller write in order, comparing the position and root. */
function compareHistory(
  kinds: readonly (string | readonly string[])[],
  operations: readonly {
    readonly input: Settlement;
    readonly path: FieldPath;
  }[],
) {
  const schema: Schema = {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      c: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: kinds.map((type, index) => ({
          controls: { active: '../' + ['a', 'b', 'c'][index] },
          items: { type },
        })),
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference: Result | undefined;
  for (const { input, path } of operations) {
    reference = step(schema, reference?.state, input);
    const actual = operation(
      state,
      'kind' in input && input.kind === 'load'
        ? {
            kind: 'load',
            scope: 'mount',
            value: copyCallerInput(input.value, state.blueprint.root),
            option: WriteOption.None,
          }
        : {
            kind: 'write',
            write: callerWrite(
              { path },
              copyCallerInput('value' in input ? input.value : undefined),
              WriteOption.None,
            ),
          },
    );
    if (actual.kind !== 'settled')
      throw Error('Expected a completed operation');
    const fields = [...actual.published.fields.values()].filter(
      (field) => field.context.dataPath === '/list/0',
    );
    const reading = reference.readings.get('/list/0');
    expect
      .soft(actual.published.output)
      .toEqual(reference.readings.get('')?.output);
    expect
      .soft(
        fields.map(({ value, types, hasTypeConflict }) => ({
          value,
          types,
          hasTypeConflict,
        })),
      )
      .toEqual(
        reading?.isLive
          ? [
              {
                value: reading.value,
                types: reading.types,
                hasTypeConflict: reading.hasTypeConflict,
              },
            ]
          : [],
      );
  }
}

it('reads the fold whose kinds match the intersection of selected declarations', () => {
  compareHistory(
    [['string', 'number'], 'number'],
    [
      {
        input: { kind: 'load', value: { a: true, b: false, list: ['7'] } },
        path: [],
      },
      { input: { path: '/b', value: true }, path: ['b'] },
      { input: { path: '/a', value: false }, path: ['a'] },
      { input: { path: '/a', value: true }, path: ['a'] },
      { input: { path: '/b', value: false }, path: ['b'] },
    ],
  );
});

it('keeps an unselected holder live while other folds conflict', () => {
  compareHistory(
    ['string', 'number', 'boolean'],
    [
      {
        input: {
          kind: 'load',
          value: { a: true, b: false, c: false, list: ['text'] },
        },
        path: [],
      },
      {
        input: {
          path: '',
          value: { a: false, b: true, c: true, list: ['text'] },
        },
        path: [],
      },
      { input: { path: '/a', value: true }, path: ['a'] },
      { input: { path: '/c', value: false }, path: ['c'] },
      { input: { path: '/b', value: false }, path: ['b'] },
    ],
  );
});
