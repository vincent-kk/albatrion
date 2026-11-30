import { expect, it } from 'vitest';

import { step } from '../../__tests__/step-reference/step';
import type { State } from '../../__tests__/step-reference/types';
import { blueprint } from '../../blueprint';
import { settle } from '../settle';
import { createSettlementState } from '../utils/operation/createSettlementState';
import { snapshotSettlement } from '../utils/operation/snapshotSettlement';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { operationInput } from './fixtures/operationInput';

it('a failed operation leaves the state of its checkpoint', () => {
  const schema = {
    type: 'object',
    properties: {
      go: { type: 'boolean' },
      p: { type: ['string', 'number'] },
      copy: { type: ['string', 'number'], controls: { derived: '../p' } },
      rate: { type: 'number' },
      manual: {
        type: 'number',
        controls: {
          active: '../copy !== "never"',
          derived: '../rate * 10',
        },
      },
    },
    allOf: [
      {
        controls: { active: './go === true && ./copy === 42' },
        properties: { p: { type: 'string' } },
      },
      {
        controls: { active: './go !== true || ./copy !== 42' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const operations = [
    { kind: 'load', value: { go: false, p: '42', rate: 1 } },
    { path: '/manual', value: 999 },
    { path: '/go', value: true },
    { path: '/go', value: false },
  ] as const;
  const analysis = blueprint(schema, {
    bindUnionChildren: true,
    deferRecursiveShape: true,
  });
  const options = { disableAutomaticWrites: false, unsetOnInactive: false };
  const first = createSettlementState(analysis, options);
  const replay = createSettlementState(analysis, options);
  let state: State | undefined;
  for (const [index, operation] of operations.entries()) {
    const baseline = first.baseline;
    const memory = [...first.memory];
    const reference = step(schema, state, operation);
    state = reference.state;
    const outcome = settle(first, operationInput(operation));
    const reproduced = settle(replay, operationInput(operation));
    expect(reproduced).toEqual(outcome);
    expect(snapshotSettlement(replay)).toEqual(snapshotSettlement(first));
    compareSettlementReading(first, outcome, reference);
    if (index === 2) {
      expect(outcome).toMatchObject({ checkpoint: 'callerOnly' });
      expect(first.baseline).toBe(baseline);
      expect([...first.memory]).toEqual(memory);
      expect(
        [...first.sources.values()].find(({ path }) => path[0] === 'go')?.value,
      ).toBe(true);
    }
    if (index === 3)
      expect(first.baseline.output).toMatchObject({ manual: 999 });
  }
});
