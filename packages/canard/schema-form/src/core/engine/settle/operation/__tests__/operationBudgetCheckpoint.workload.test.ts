import { expect, it } from 'vitest';

import { catalogue } from '../../../__tests__/step-reference/scene-comparison/catalogue';
import { step } from '../../../__tests__/step-reference/step';
import type { Settlement } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { snapshotSettlement } from '../../__tests__/fixtures/snapshotSettlement';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('reports the refused array lifetime before rollback and calls only the first sixty-four handlers', () => {
  const calls: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      arr: {
        type: 'array',
        items: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) => {
              calls.push(value);
              if (typeof value !== 'number') return undefined;
              return {
                '/arr': Array.from({ length: value + 2 }, (_, index) => index),
              };
            },
          },
        },
      },
    },
  };
  const analysis = blueprint(schema);
  const options = { disableAutomaticWrites: false, unsetOnInactive: false };
  const state = createSettlementState(analysis, options);
  const checkpoint = createSettlementState(analysis, options);
  const load: Settlement = { kind: 'load', value: { arr: [] } };
  let reference = step(schema, undefined, load);
  const write: Settlement = { path: '/arr', value: [0] };
  compareSettlementReading(
    state,
    settle(state, operationInput(load)),
    reference,
  );
  expect(calls.splice(0)).toEqual([]);
  reference = step(schema, reference.state, write);
  const expectedCalls = calls.splice(0);
  const failed = settle(state, operationInput(write));
  compareSettlementReading(state, failed, reference);
  expect(calls.splice(0)).toEqual(expectedCalls);
  expect(expectedCalls).toHaveLength(64);
  expect(failed).toMatchObject({
    checkpoint: 'firstSolved',
    published: { output: { arr: [0] } },
    reports: [
      {
        kind: 'budget',
        phase: reference.error?.kind,
        participants: [
          {
            path: reference.error?.members[0].path,
            schemaPath: '#/properties/arr/items/controls/injectTo',
          },
        ],
      },
    ],
  });
  expect(reference.error?.members.map(({ path }) => path)).toEqual(['/arr/64']);

  settle(checkpoint, operationInput(load));
  settle(checkpoint, operationInput({ ...write, automatic: 'off' }));
  expect(snapshotSettlement(state)).toEqual(snapshotSettlement(checkpoint));
  const replay = operationInput({ path: '/arr', value: [] });
  expect(settle(state, replay)).toEqual(settle(checkpoint, replay));
});

it('carries the firing allowance without the sibling default allowance', () => {
  const entry = catalogue.find(
    ({ scene }) =>
      scene.id === 'requirements/item-trigger-default-that-moves-to-a-new-item',
  );
  if (!entry || typeof entry.scene.schema !== 'object')
    throw Error('Expected the moving default and firing form');
  const schema = entry.scene.schema;
  const input = { kind: 'load' as const, value: entry.scene.load };
  const write = { path: '/items', value: [{ v: 1 }] };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const initial = step(schema, undefined, input);
  compareSettlementReading(
    state,
    settle(state, operationInput(input)),
    initial,
  );
  const expected = step(schema, initial.state, write);
  expect(expected.error?.kind).toBe('inject');
  compareSettlementReading(
    state,
    settle(state, operationInput(write)),
    expected,
  );
});
