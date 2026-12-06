import { expect, it } from 'vitest';

import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { operationInput } from '../../__tests__/fixtures/operationInput';

it('leaves no trace for a context equal to the current one and settles a different one', () => {
  const label = { calls: 0 };
  const read = () => {
    label.calls++;
    return 'shown';
  };
  const state = createSettlementState(
    blueprint({
      type: 'object',
      properties: {
        title: { type: 'string', controls: { derived: '@.read()' } },
      },
    }),
    { disableAutomaticWrites: false, unsetOnInactive: false },
  );
  operation(state, operationInput({ kind: 'load', value: {} }));
  operation(state, {
    kind: 'context',
    context: { read, tone: { name: 'plain' } },
    option: WriteOption.Overwrite,
  });
  const baseline = state.baseline;
  const calls = label.calls;
  const equal = operation(state, {
    kind: 'context',
    context: { tone: { name: 'plain' }, read },
    option: WriteOption.Overwrite,
  });
  expect(equal).toMatchObject({ kind: 'settled', published: baseline, reports: [] });
  // Observed: publishRecordOutcome.ts:78 reads `published === previous` to decide what consumers are told, and
  // operation.ts:257 keeps the baseline the next operation starts from.
  expect(state.baseline).toBe(baseline);
  expect(label.calls).toBe(calls);
  const different = operation(state, {
    kind: 'context',
    context: { tone: { name: 'bold' }, read },
    option: WriteOption.Overwrite,
  });
  expect(different.kind === 'settled' && different.published).not.toBe(baseline);
});
