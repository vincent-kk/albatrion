import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('compares installed storage through departure and restoration', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      p: { type: 'string', controls: { active: '../open' } },
    },
  };
  const load: Settlement = { kind: 'load', value: { open: true, p: 'v' } };
  const close: Settlement = { path: '/open', value: false };
  const reopen: Settlement = { path: '/open', value: true };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference = step(schema, undefined, load);
  compareSettlementReading(
    state,
    operation(state, operationInput(load)),
    reference,
  );
  reference = step(schema, reference.state, close);
  const closed = operation(state, operationInput(close));
  expect(
    [...state.sources.values()]
      .filter((slot) => slot.path[0] === 'p')
      .map(({ value }) => value),
  ).toStrictEqual(['v']);
  expect(reference.state.sources.children.get('p')?.raw).toBe('v');
  compareSettlementReading(state, closed, reference);
  reference = step(schema, reference.state, reopen);
  const reopened = operation(state, operationInput(reopen));
  expect(
    reopened.kind === 'settled' && reopened.published.output,
  ).toStrictEqual({ open: true, p: 'v' });
  compareSettlementReading(state, reopened, reference);
});
