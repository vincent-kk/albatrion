import { it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { blueprint } from '../../../blueprint';
import type { BlueprintSchema } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { mountPublicTree } from '../../__tests__/fixtures/mountPublicTree';
import { runOnStepReference } from '../../__tests__/fixtures/runOnStepReference';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it.each(['oneOf', 'anyOf'] as const)(
  'selects %s fragment controls at each child the fragment declares',
  (keyword) => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string' },
        other: { type: 'string' },
      },
      [keyword]: [
        {
          properties: { target: { type: 'string' } },
          controls: { derived: './source' },
        },
      ],
    };
    runOnStepReference(schema, () => {
      const { at } = mountPublicTree(schema, { source: 'A' });
      at('/source').setValue('B');
    });
  },
);

it('reports the diagnostic reading of a loop closed by a selected fragment formula', () => {
  const chain = Array.from({ length: 65 }, (_, index) => 'v' + index);
  const schema = {
    type: 'object',
    properties: {
      sum: {
        type: 'number',
        controls: {
          derived: chain.map((name) => '(../' + name + ' || 0)').join(' + '),
        },
      },
      seed: { type: 'number' },
      ...Object.fromEntries(
        chain.map((name, index) => [
          name,
          {
            type: 'number',
            controls: { derived: '../' + (chain[index + 1] ?? 'seed') },
          },
        ]),
      ),
    },
    oneOf: [
      {
        properties: { v64: { type: 'number' } },
        controls: { derived: './sum' },
      },
    ],
  } satisfies BlueprintSchema;
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = step(schema, undefined, { kind: 'load', value: { seed: 1 } });
  compareSettlementReading(
    state,
    operation(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput({ seed: 1 }, state.blueprint.root),
      option: WriteOption.None,
    }),
    load,
  );
  compareSettlementReading(
    state,
    operation(state, {
      kind: 'write',
      write: callerWrite({ path: ['seed'] }, 2, WriteOption.None),
    }),
    step(schema, load.state, { path: '/seed', value: 2 }),
  );
});
