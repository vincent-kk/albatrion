import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';
import { WriteOption } from '../../types/value';
import { operation as settle } from '../operation/operation';
import type { ModelValue } from '../types/modelData';
import { callerWrite } from '../utils/writes/callerWrite';
import { createSettlementState } from '../operation/utils/state/createSettlementState';

it.each([256, 257, 5000])(
  'bounds supplied recursive source expansion at field depth %i',
  (depth) => {
    const schema = {
      $defs: {
        node: {
          type: ['object', 'null'],
          properties: {
            next: { $ref: '#/$defs/node', controls: { active: true } },
          },
        },
      },
      $ref: '#/$defs/node',
    };
    let value: ModelValue = null;
    for (let index = 0; index < depth; index++) value = { next: value };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const result = settle(state, {
      kind: 'load',
      scope: 'mount',
      value,
      option: WriteOption.None,
    });
    if (result.kind !== 'settled') throw Error('Expected a supplied load');
    const depths = [...result.published.fields.values()].map(
      ({ path }) => path.length,
    );
    expect(Math.max(...depths)).toBe(256);
    if (depth === 256) expect(result.reports).toEqual([]);
    else
      expect(result.reports).toMatchObject([
        {
          kind: 'recursiveShape',
          error: { code: FormErrorCode.RecursiveShapeDiverged },
        },
      ]);
  },
);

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
  for (let index = 0; index < 300; index++) tree = { next: tree };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const load = settle(state, {
    kind: 'load',
    scope: 'mount',
    value: { open: false, tree },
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

it.each([257, 5000])(
  'bounds a supplied recursive replacement at depth %i',
  (depth) => {
    const schema = {
      $defs: {
        node: {
          type: ['object', 'null'],
          properties: {
            next: { $ref: '#/$defs/node', controls: { active: true } },
          },
        },
      },
      $ref: '#/$defs/node',
    };
    let value: ModelValue = null;
    for (let index = 0; index < depth; index++) value = { next: value };
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: null,
      option: WriteOption.None,
    });
    const result = settle(state, {
      kind: 'write',
      write: callerWrite({ path: [] }, value, WriteOption.None),
    });
    expect(result).toMatchObject({
      checkpoint: 'firstSolved',
      reports: [
        {
          kind: 'recursiveShape',
          error: { code: FormErrorCode.RecursiveShapeDiverged },
        },
      ],
    });
    if (result.kind !== 'settled') throw Error('Expected a caller checkpoint');
    expect(
      Math.max(
        ...[...result.published.fields.values()].map(({ path }) => path.length),
      ),
    ).toBe(256);
  },
);
