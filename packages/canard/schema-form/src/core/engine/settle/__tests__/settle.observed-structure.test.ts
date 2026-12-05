import { expect, it } from 'vitest';

import { same } from '../../__tests__/step-reference/same';
import { step } from '../../__tests__/step-reference/step';
import type { Schema } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { createSettlementState, operation } from '../operation';
import { copyCallerInput } from '../utils/writes/copyCallerInput';
import { compareSettlementReading } from './fixtures/compareSettlementReading';

/** Hand readings preserve presence even though both alternatives contain undefined. */
const examples: {
  name: string;
  schema: Schema;
  value: unknown;
  changed: unknown;
}[] = [
  {
    name: 'own undefined key',
    schema: { type: 'object', options: { terminal: true } },
    value: { a: undefined },
    changed: {},
  },
  {
    name: 'array hole',
    schema: { type: 'array', options: { terminal: true } },
    value: Array<unknown>(1),
    changed: [undefined],
  },
];

it.each(examples)(
  'compares terminal output with an $name',
  ({ schema, value, changed }) => {
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const actual = operation(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    });
    const reference = step(schema, undefined, { kind: 'load', value });
    const root = reference.readings.get('');
    if (!root || actual.kind !== 'settled')
      throw Error('Missing root load result');
    expect(actual.published.output).toStrictEqual(value);
    expect(root.output).toStrictEqual(value);
    compareSettlementReading(state, actual, reference);

    const readings = new Map(reference.readings);
    readings.set('', { ...root, output: changed });
    expect(() =>
      compareSettlementReading(state, actual, { ...reference, readings }),
    ).toThrow();
    expect(same(root.output, changed)).toBe(false);
  },
);
