import { expect, it } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { step } from '../../__tests__/step-reference/step';
import {
  dispatchBatch,
  dispatchContextChange,
  dispatchMount,
  dispatchSetValue,
} from '../../write';
import { readFormState } from '../publish/utils/record/readFormState';

it('compares generated context replacements through the mounted entry and in a batch', () => {
  const totals = {
    opensField: 0,
    changesDerived: 0,
    equalReadings: 0,
    inBatch: 0,
  };
  for (let seed = 0; seed < 48; seed++) {
    const schema = {
      type: 'object',
      properties: {
        amount: { type: 'number' },
        shown: {
          type: 'number',
          default: seed,
          controls: { active: '@.open === true' },
        },
        total: {
          type: 'number',
          controls: { derived: 'Number(../amount ?? 0) * @.scale' },
        },
      },
    } as const;
    const initial = { amount: seed + 1 };
    const startingContext = { open: false, scale: seed + 2 };
    const { root, runtime } = createDispatchTree(schema);
    runtime.context = startingContext;
    dispatchMount(root, initial);
    let reference = step(schema, undefined, {
      kind: 'load',
      value: initial,
      context: startingContext,
    });
    const equalEndpoint = () => {
      expect(root.__outputValue__, String(seed)).toEqual(
        reference.readings.get('')?.output,
      );
      expect(Object.keys(root.__childrenByName__ ?? {}).sort()).toEqual(
        [...reference.readings]
          .filter(([path, reading]) => path !== '' && reading.isLive)
          .map(([path]) => path.slice(1))
          .sort(),
      );
      const actualInputs = readFormState(root).memory.flatMap(({ value }) =>
        value.derivedKey ? [value.derivedKey.inputs] : [],
      );
      expect(actualInputs).toEqual(
        [...reference.state.memory.keys.values()].map(({ inputs }) => inputs),
      );
    };
    equalEndpoint();

    const opened = { ...startingContext, open: true };
    reference = step(schema, reference.state, {
      kind: 'context',
      value: opened,
    });
    dispatchContextChange(root, opened);
    equalEndpoint();
    expect(root.__childrenByName__?.shown?.__value__).toBe(seed);
    totals.opensField++;

    const scaled = { ...opened, scale: seed + 3 };
    reference = step(schema, reference.state, {
      kind: 'context',
      value: scaled,
    });
    dispatchContextChange(root, scaled);
    equalEndpoint();
    expect(root.__childrenByName__?.total?.__value__).toBe(
      (seed + 1) * (seed + 3),
    );
    totals.changesDerived++;

    const equivalent = { ...scaled, unused: seed };
    const output = root.__outputValue__;
    reference = step(schema, reference.state, {
      kind: 'context',
      value: equivalent,
    });
    dispatchContextChange(root, equivalent);
    equalEndpoint();
    expect(root.__outputValue__).toEqual(output);
    totals.equalReadings++;

    const amount = root.__childrenByName__?.amount;
    if (!amount) throw Error('Expected an amount record');
    const batched = { ...scaled, scale: seed + 4 };
    reference = step(schema, reference.state, {
      kind: 'batch',
      writes: [
        { kind: 'context', value: batched },
        { path: '/amount', value: seed + 3 },
      ],
    });
    dispatchBatch(root, () => {
      dispatchContextChange(root, batched);
      dispatchSetValue(amount, seed + 3);
    });
    equalEndpoint();
    totals.inBatch++;
  }
  expect(totals).toEqual({
    opensField: 48,
    changesDerived: 48,
    equalReadings: 48,
    inBatch: 48,
  });
  console.log('SETTLEMENT_CONTEXT_REPLACEMENTS', JSON.stringify(totals));
});
