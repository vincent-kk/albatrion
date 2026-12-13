import { expect, it } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { gateHistoryCases } from '../../__tests__/fixtures/gateHistoryCases';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it.each([
  gateHistoryCases[0],
  gateHistoryCases[1],
  gateHistoryCases[2],
  gateHistoryCases[3],
  gateHistoryCases[4],
  gateHistoryCases[5],
  gateHistoryCases[6],
  gateHistoryCases[7],
  gateHistoryCases[8],
  gateHistoryCases[9],
  gateHistoryCases[10],
  gateHistoryCases[11],
  gateHistoryCases[12],
  gateHistoryCases[13],
  gateHistoryCases[14],
].filter((fixture) => !fixture.name.startsWith('S1 shared key, K=1') && !fixture.name.startsWith('S2 ')))(
  'reads the gate history $name as the reference at every operation',
  (fixture) => {
    expect(gateHistoryCases).toHaveLength(15);
    const schema = fixture.schema;
    if (!isPlainObject<Schema>(schema)) throw Error('Expected an object form');
    const provider = ajvConditionProvider();
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
      predicate: (condition, value) => provider(condition)?.(value),
    });
    const operations: Settlement[] = [
      { kind: 'load', value: fixture.input },
      ...fixture.writes,
    ];
    let before: State | undefined;
    for (const operation of operations) {
      const expected = step(schema, before, operation, {
        conditionProvider: provider,
      });
      compareSettlementReading(
        state,
        settle(state, operationInput(operation)),
        expected,
      );
      before = expected.state;
    }
  },
);
