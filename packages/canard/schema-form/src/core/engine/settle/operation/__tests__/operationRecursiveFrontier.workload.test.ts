import { expect, it } from 'vitest';

import { causalBudgetTree } from '../../../__tests__/step-reference/fixtures/causalBudgetTree';
import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('discovers nested recursive demands beneath nonrecursive ancestors', () => {
  const { $defs, ...tree } = causalBudgetTree(['left', 'right'], 'own', 5);
  const schema = {
    $defs,
    type: 'object',
    properties: { tree },
  };
  const input = { kind: 'load' as const, value: { tree: {} } };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const reference = step(schema, undefined, input);
  const actual = settle(state, operationInput(input));
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  const hasNestedDemand = '/tree/left/right/left/right/left';
  const live = [...actual.published.fields.values()].map(
    ({ context }) => context.dataPath,
  );
  const expected = [...reference.readings]
    .filter(([, reading]) => reading.isLive)
    .map(([path]) => path);
  expect(expected).toContain(hasNestedDemand);
  expect(new Set(live)).toEqual(new Set(expected));
});
