import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('compares the consumed default and authored ordered formula inputs', () => {
  const schema = {
    type: 'object',
    properties: {
      n: { type: 'number', default: 1 },
      d: { type: 'number', controls: { derived: '../n' } },
    },
  };
  const load = { kind: 'load', value: {} } as const;
  const reference = step(schema, undefined, load);
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const actual = operation(state, operationInput(load));
  const n = reference.state.sources.children.get('n');
  const d = reference.state.sources.children.get('d');
  if (!n || !d) throw Error('Expected both committed source slots');
  expect(reference.state.memory.marks.has(n.id)).toBe(true);
  expect(reference.state.memory.keys.get(d.id)?.inputs).toStrictEqual([1]);
  compareSettlementReading(state, actual, reference);
});
