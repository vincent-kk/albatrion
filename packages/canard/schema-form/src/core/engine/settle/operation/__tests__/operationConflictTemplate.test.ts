import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('reports a conflict with the static template of a shared scalar field', () => {
  const schema = {
    type: 'object',
    properties: { enabled: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './enabled' },
        properties: { shared: { type: 'number' } },
      },
      {
        controls: { active: './enabled' },
        properties: { shared: { type: 'string' } },
      },
    ],
  };
  const analysis = blueprint(schema);
  const state = createSettlementState(analysis, {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const value = { enabled: false };
  const initial = step(schema, undefined, { kind: 'load', value });
  compareSettlementReading(
    state,
    operation(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(value, state.blueprint.root),
      option: WriteOption.None,
    }),
    initial,
  );

  const reference = step(schema, initial.state, {
    path: '/enabled',
    value: true,
  });
  const actual = operation(state, {
    kind: 'write',
    write: callerWrite({ path: ['enabled'] }, true, WriteOption.None),
  });
  compareSettlementReading(state, actual, reference);
  expect(reference.readings.get('/shared')?.hasTypeConflict).toBe(true);
  const field = [...state.baseline.fields.values()].find(
    ({ context }) => context.dataPath === '/shared',
  );
  const template = analysis.root.childEntries.find(
    ({ name }) => name === 'shared',
  )?.node;
  expect(template?.schemaType).toBe('number');
  expect(field?.template).toBe(template?.id);
});
