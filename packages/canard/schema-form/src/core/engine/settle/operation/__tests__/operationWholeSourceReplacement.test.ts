import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { unionReplacementForm } from '../../../__tests__/fixtures/unionReplacementForm';
import type { Schema } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSelectedFieldHistory } from '../../__tests__/fixtures/compareSelectedFieldHistory';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

const matrixSchema: Schema = {
  type: 'object',
  properties: {
    mode: { type: 'string' },
    p: {
      type: ['object', 'array', 'number', 'null'],
      properties: { x: { type: 'number' } },
      items: { type: 'number' },
    },
  },
  allOf: [
    {
      controls: { active: './mode === "a"' },
      properties: { p: { type: ['array', 'null'] } },
    },
    {
      controls: { active: './mode === "o"' },
      properties: { p: { type: 'object' } },
    },
  ],
};

const previousSources = [
  { name: 'object', value: { x: '2', oldExtra: 5 } },
  { name: 'array', value: [7, 8] },
  { name: 'scalar', value: 7 },
  { name: 'absent', value: undefined },
];

const replacements = [
  {
    name: 'object',
    value: { newExtra: 6 },
    source: { newExtra: 6 },
    own: ['object', { newExtra: 6 }, undefined, undefined],
  },
  {
    name: 'array',
    value: [3],
    source: [3],
    own: ['array', undefined, { length: 1, rawExtras: [] }, undefined],
  },
  {
    name: 'scalar',
    value: 4,
    source: 4,
    own: [undefined, undefined, undefined, 4],
  },
  {
    name: 'null',
    value: null,
    source: null,
    own: [undefined, undefined, undefined, null],
  },
];

it.each(previousSources)(
  'replaces an own $name source with each written kind',
  (previous) => {
    const data = { mode: 'a', p: previous.value };
    for (const replacement of replacements) {
      const state = createSettlementState(blueprint(matrixSchema), {
        disableAutomaticWrites: false,
        unsetOnInactive: false,
      });
      const write = { path: '/p', value: replacement.value };
      operation(state, operationInput({ kind: 'load', value: data }));
      operation(state, operationInput(write));
      const source = [...state.sources.values()].find(
        ({ path }) => path.length === 1 && path[0] === 'p',
      );
      if (!source) throw Error('Missing stored source');
      expect
        .soft(
          [source.rawContainer, source.object, source.array, source.value],
          replacement.name,
        )
        .toStrictEqual(replacement.own);

      const { root, thrownErrors } = startSceneRun(
        { schema: matrixSchema },
        data,
      );
      expect(thrownErrors).toEqual([]);
      const node = root.find('/p');
      if (!node) throw Error('Missing public node');
      node.setValue(replacement.value);
      expect
        .soft(node.source, replacement.name)
        .toStrictEqual(replacement.source);
      if (previous.name === 'object')
        expect
          .soft(root.inactiveValues)
          .toContainEqual({ path: '/p/x', value: '2' });
    }
  },
);

it.each([
  { name: 'array', value: [3], writeBack: true },
  { name: 'scalar', value: 4, writeBack: false },
])(
  'keeps the inactive child when an $name replaces the source',
  ({ value, writeBack }) => {
    const { schema, data } = unionReplacementForm;
    const state = compareSelectedFieldHistory(schema, [
      { kind: 'load', value: data },
      { path: '/p', value },
      { path: '/mode', value: 'o' },
      ...(writeBack ? [{ path: '/p', value: { x: 2 } }] : []),
    ]);
    if (writeBack) return;
    const source = [...state.sources.values()].find(
      ({ path }) => path.length === 1 && path[0] === 'p',
    );
    if (!source) throw Error('Missing retained scalar');
    expect([
      source.rawContainer,
      source.object,
      source.array,
      source.value,
    ]).toStrictEqual([undefined, undefined, undefined, 4]);
  },
);
