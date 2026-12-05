import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('moves derived keys and default marks with a surviving item through removal and insertion', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        d: { type: 'number', controls: { derived: '../x * 2' } },
        label: { type: 'string', default: 'default' },
      },
    },
  };
  const data = [{ x: 1 }, { x: 2 }];
  const mounted = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference = step(schema, undefined, { kind: 'load', value: data });
  compareSettlementReading(
    mounted,
    settle(mounted, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(data, mounted.blueprint.root),
      option: WriteOption.None,
    }),
    reference,
  );
  for (const [name, value] of [
    ['d', 99],
    ['label', undefined],
  ] as const) {
    reference = step(schema, reference.state, { path: '/1/' + name, value });
    compareSettlementReading(
      mounted,
      settle(mounted, {
        kind: 'write',
        write: callerWrite(
          { path: [1, name] },
          copyCallerInput(value),
          WriteOption.None,
        ),
      }),
      reference,
    );
  }
  const original = [...mounted.baseline.fields.values()].find(
    ({ context }) => context.dataPath === '/1',
  )?.instance;
  expect(original).toBeDefined();
  for (const operation of [
    { kind: 'remove', index: 0 },
    { kind: 'insert', index: 0, value: { x: 5 } },
  ] as const) {
    reference = step(schema, reference.state, { ...operation, path: '' });
    compareSettlementReading(
      mounted,
      settle(mounted, {
        kind: 'array',
        target: { path: [] },
        operation,
        option: WriteOption.None,
      }),
      reference,
    );
    const path = operation.kind === 'remove' ? '/0' : '/1';
    expect(
      [...mounted.baseline.fields.values()].find(
        ({ context }) => context.dataPath === path,
      )?.instance,
    ).toBe(original);
  }
  reference = step(schema, reference.state, { kind: 'reset', path: '/0' });
  compareSettlementReading(
    mounted,
    settle(mounted, {
      kind: 'reset',
      target: { path: [0] },
      option: WriteOption.None,
    }),
    reference,
  );
});
