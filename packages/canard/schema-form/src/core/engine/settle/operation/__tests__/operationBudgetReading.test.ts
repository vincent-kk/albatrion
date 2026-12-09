import { expect, it } from 'vitest';

import { readReferenceBudgets } from '../../../__tests__/fixtures/readReferenceBudgets';
import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { causalBudgetRows } from '../../../__tests__/step-reference/fixtures/causalBudgetRows';
import { step } from '../../../__tests__/step-reference/step';
import type { Settlement } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareOperationReports } from '../../__tests__/fixtures/compareOperationReports';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('compares every budget phase and authored refusal address per member', () => {
  const schema = {
    type: 'object',
    properties: { a: causalBudgetRows(1), b: causalBudgetRows(1) },
  };
  const template = compileSchema(schema);
  const load: Settlement = {
    kind: 'load',
    value: { a: { rows: [] }, b: { rows: [] } },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference = step(schema, undefined, load);
  operation(state, operationInput(load));
  for (const key of ['a', 'b']) {
    const member: Settlement = {
      kind: 'push',
      path: '/' + key + '/rows',
      value: 0,
    };
    reference = step(schema, reference.state, member);
    const actual = operation(state, operationInput(member));
    if (actual.kind !== 'settled') throw Error('Expected a settlement outcome');
    expect(readReferenceBudgets(reference, template)).toStrictEqual([
      {
        phase: 'inject',
        members: [
          {
            path: '/' + key + '/rows/64',
            schemaPath:
              '#/properties/' +
              key +
              '/properties/rows/items/controls/injectTo',
          },
        ],
      },
    ]);
    compareOperationReports(actual, reference, template);
  }
});
