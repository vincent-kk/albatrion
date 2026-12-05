import { expect, it } from 'vitest';

import { itemFolds } from '../../../__tests__/step-reference/itemFolds';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('discards an intervening item source and keeps a previously ended lifetime empty', () => {
  const numericInputs: unknown[] = [];
  const schema = {
    ...itemFolds,
    properties: {
      ...itemFolds.properties,
      phase: {
        type: 'number',
        controls: {
          injectTo: (phase: unknown, context: { rootValue: unknown }) => {
            numericInputs.push(context.rootValue);
            if (phase === 1) return { '/numeric': true, '/phase': 2 };
            if (phase === 2) return { '/list/0': 7, '/phase': 3 };
            if (phase === 3) return { '/numeric': false };
            return {};
          },
        },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  settle(state, {
    kind: 'load',
    scope: 'mount',
    value: copyCallerInput(
      { numeric: true, list: [4], phase: 0 },
      state.blueprint.root,
    ),
    option: WriteOption.None,
  });
  settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['numeric'] }, false, WriteOption.None),
  });
  const transient = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['phase'] }, 1, WriteOption.None),
  });
  expect(numericInputs).toContainEqual({ numeric: true, list: [7], phase: 3 });
  expect(transient).toMatchObject({
    checkpoint: 'final',
    published: { output: { numeric: false, list: [null] } },
  });
  const restored = settle(state, {
    kind: 'write',
    write: callerWrite({ path: ['numeric'] }, true, WriteOption.None),
  });
  expect(restored).toMatchObject({
    published: { output: { numeric: true, list: [null] } },
  });
});
