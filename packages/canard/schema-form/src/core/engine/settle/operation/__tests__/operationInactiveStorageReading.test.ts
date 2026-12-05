import { expect, it } from 'vitest';

import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { listFields } from '../../../__tests__/step-reference/listFields';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { indexInactiveStorage } from '../../__tests__/fixtures/indexInactiveStorage';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { readEngineInactiveStorage } from '../../__tests__/fixtures/readEngineInactiveStorage';
import { readReferenceInactiveStorage } from '../../__tests__/fixtures/readReferenceInactiveStorage';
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

it('tuple tail', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      rows: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        controls: { active: '../open' },
      },
    },
  };
  const load: Settlement = {
    kind: 'load',
    value: { open: true, rows: ['typed', 2, 'tail'] },
  };
  const close: Settlement = { path: '/open', value: false };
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
  if (closed.kind !== 'settled') throw Error('Expected a completed operation');

  const address = JSON.stringify(['rows']);
  const engineRows = indexInactiveStorage(
    readEngineInactiveStorage(state, closed.published),
  ).get(address);
  const referenceRows = indexInactiveStorage(
    readReferenceInactiveStorage(
      listFields(compileSchema(schema), reference.state.sources),
      reference,
    ),
  ).get(address);
  const keptRows = [{ value: { '1': 2, '2': 'tail' }, extent: 3 }];
  expect.soft(engineRows, 'engine tuple tail').toStrictEqual(keptRows);
  expect.soft(referenceRows, 'reference tuple tail').toStrictEqual(keptRows);
  expect(engineRows).toStrictEqual(referenceRows);
});
