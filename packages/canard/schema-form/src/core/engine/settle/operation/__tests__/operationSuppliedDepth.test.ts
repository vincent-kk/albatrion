import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import type { ModelValue } from '../../types/modelData';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

it('reports deep input under an inactive field in the operation that supplies it', () => {
  const schema = {
    $defs: {
      node: {
        type: ['object', 'null'],
        properties: {
          next: { $ref: '#/$defs/node', controls: { active: true } },
        },
      },
    },
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      tree: { $ref: '#/$defs/node', controls: { active: '../open === true' } },
    },
  };
  let tree: ModelValue = null;
  for (let index = 0; index < 600; index++) tree = { next: tree };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = settle(state, {
    kind: 'load',
    scope: 'mount',
    value: copyCallerInput({ open: false, tree }, state.blueprint.root),
    option: WriteOption.None,
  });
  expect(load).toMatchObject({
    checkpoint: 'firstSolved',
    reports: [
      {
        kind: 'recursiveShape',
        error: { code: FormErrorCode.RecursiveShapeDiverged },
      },
    ],
  });
});
