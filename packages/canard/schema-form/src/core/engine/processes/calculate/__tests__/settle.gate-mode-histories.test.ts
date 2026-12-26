import { describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { ValidationMode } from '../../../foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '../../../foundations/types/value';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchBatch,
  dispatchClear,
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
  dispatchWriteInput,
} from '../../dispatch';
import { settleFieldNodeMount } from '../processes/translate';
import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
import { gateHistoryCases } from './fixtures/gateHistoryCases';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';
import { conditional } from './fixtures/settle.gate-mode-histories.setup';
import { runGateHistory } from './helpers/runGateHistory';

/** Each row narrows itself with its own `if` and selects a branch by `kind`. */
const itemGates: BlueprintSchema = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          v: { type: 'string' },
        },
        if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
        then: { properties: { v: { minLength: 2 } } },
        oneOf: [
          {
            controls: { active: './kind === "a"' },
            properties: { a: { type: 'string', default: 'A' } },
          },
          {
            controls: { active: './kind !== "a"' },
            properties: { b: { type: 'string', default: 'B' } },
          },
        ],
      },
    },
  },
};

/**
 * One row of the item-gated form.
 * @param index - Row index; odd rows select branch `b`
 * @returns The row value
 */
const row = (index: number) => ({
  kind: index % 2 ? 'b' : 'a',
  v: `v${index}`,
});

/**
 * Mount the item-gated form without validation.
 * @param value - Mounted value
 * @returns The mounted root
 */
const mountItemGates = (value: unknown): DispatchTestNode => {
  const { root, runtime } = createDispatchTree(
    itemGates,
    value,
    createTestValidator(),
  );
  runtime.validationMode = ValidationMode.None;
  dispatchMount(root, value, { deferValidation: true });
  return root;
};

/**
 * Arrange the rows on the reference, then compare the published value and row schemas with a fresh load.
 * @param count - Number of mounted rows
 * @param arrange - Public array operations on the rows host
 */
const arrangeAgainstFresh = (
  count: number,
  arrange: (list: DispatchTestNode) => void,
) => {
  const read = (form: DispatchTestNode) => ({
    value: form.__value__,
    schemas: (getDispatchNode(form, 'rows').children ?? []).map(
      (item) => item.__schema__.schema,
    ),
  });
  const live = runOnStepReference(
    itemGates,
    () => {
      const root = mountItemGates({
        rows: Array.from({ length: count }, (_, index) => row(index)),
      });
      arrange(getDispatchNode(root, 'rows'));
      return read(root);
    },
    conditional,
  );
  expect(live).toEqual(read(mountItemGates(structuredClone(live.value))));
};

describe('gate modes and arrangements settle as the reference does', () => {
  it.each(
    [
      gateHistoryCases[0],
      gateHistoryCases[1],
      gateHistoryCases[2],
      gateHistoryCases[3],
      gateHistoryCases[4],
      gateHistoryCases[5],
      gateHistoryCases[6],
      gateHistoryCases[7],
      gateHistoryCases[8],
      gateHistoryCases[9],
      gateHistoryCases[10],
      gateHistoryCases[11],
      gateHistoryCases[12],
      gateHistoryCases[13],
      gateHistoryCases[14],
    ].filter(
      (fixture) =>
        !fixture.name.startsWith('S1 shared key, K=1') &&
        !fixture.name.startsWith('S2 '),
    ),
  )('$name', (fixture) => {
    const history = () => runGateHistory(fixture);
    // A value under a branch that does not apply is an undeclared key, and two conditions can hold each other open. Only
    // the wave reference knows both.
    if (/^S6 validator|^S3 fixed-start/.test(fixture.name))
      runOnWaveReference(fixture.schema, history);
    else runOnStepReference(fixture.schema, history, conditional);
  });

  it.each(['S3 late', 'S5 overlay'])(
    '%s publishes its output after a changed projected read',
    (prefix) => {
      const fixture = gateHistoryCases.find((item) =>
        item.name.startsWith(prefix),
      )!;
      const outputs: unknown[] = [];
      runOnStepReference(
        fixture.schema,
        () =>
          runGateHistory(fixture, (root) => {
            outputs.push(root.__outputValue__);
          }),
        conditional,
      );
      if (prefix.startsWith('S3'))
        expect(outputs[outputs.length - 1]).toEqual({
          mode: 'x',
          p: 'P',
          extra: 'on',
        });
      else expect(outputs[1]).toEqual({ flag: true });
    },
  );

  it.each(['active', 'if', 'discriminator'] as const)(
    '%s selects through verify and shadow modes as the reference does',
    (kind) => {
      const schema = createGatePredicateSchema(kind, 3);
      runOnStepReference(
        schema,
        () => {
          const { root } = createTestTree(schema);
          settleFieldNodeMount(root, undefined);
          for (const tag of ['tag_2', 'unknown', 'tag_0'])
            writeSettlementFixture(
              root.__childrenByName__!.kind,
              tag,
              FieldNodeWriteKind.Input,
              WriteOption.Overwrite,
            );
        },
        conditional,
      );
    },
  );

  it('S6 validator selection settles through verify and shadow modes as the reference does', () => {
    const fixture = gateHistoryCases.find((entry) =>
      entry.name.startsWith('S6 validator'),
    )!;
    runOnWaveReference(fixture.schema, () => runGateHistory(fixture));
  });

  it.each(['oneOf', 'anyOf'] as const)(
    '%s preserves multi-active declarations and warnings',
    (keyword) => {
      const schema: BlueprintSchema = {
        type: 'object',
        properties: { kind: { type: 'string' }, other: { type: 'string' } },
        [keyword]: [
          {
            controls: { active: "./kind === 'both'" },
            properties: { a: { type: 'string', default: 'A' } },
          },
          {
            controls: { active: "./kind === 'both' || ./kind === 'b'" },
            properties: { b: { type: 'string', default: 'B' } },
          },
          {
            controls: { active: "./other === 'on'" },
            properties: { c: { type: 'string', default: 'C' } },
          },
        ],
      };
      runOnStepReference(schema, () => {
        const reports: unknown[] = [];
        const { root } = createDispatchTree(schema, undefined, undefined, {
          hasConsumer: () => true,
          report: (record) => reports.push(record),
        });
        dispatchMount(root, { kind: 'none', other: 'on' });
        for (const kind of ['both', 'b', 'none', 'both'])
          dispatchWriteInput(getDispatchNode(root, 'kind'), kind);
        // Warnings reach the reporter when the public write path's chain exits.
        if (keyword === 'oneOf') expect(reports.length).toBeGreaterThan(0);
      });
    },
  );

  it('after the rows are cleared and one is pushed, the form equals a fresh load', () => {
    arrangeAgainstFresh(4, (list) => {
      dispatchClear(list);
      dispatchPush(list, row(0));
    });
  });

  it.each([
    ['remove', (list: DispatchTestNode): void => void dispatchRemove(list, 1)],
    [
      'move',
      (list: DispatchTestNode) => {
        const moved = dispatchRemove(list, 0);
        dispatchInsert(list, 2, moved);
      },
    ],
    [
      'swap by two writes',
      (list: DispatchTestNode) => {
        const first = structuredClone(getDispatchNode(list, '0').__value__);
        const second = structuredClone(getDispatchNode(list, '1').__value__);
        dispatchSetValue(getDispatchNode(list, '0'), second);
        dispatchSetValue(getDispatchNode(list, '1'), first);
      },
    ],
    [
      'clear then push',
      (list: DispatchTestNode) => {
        dispatchClear(list);
        dispatchPush(list, row(1));
      },
    ],
    [
      'a batch of those',
      (list: DispatchTestNode) =>
        dispatchBatch(list, () => {
          dispatchRemove(list, 1);
          const moved = dispatchRemove(list, 0);
          dispatchInsert(list, 1, moved);
          dispatchSetValue(getDispatchNode(list, '0'), row(1));
          dispatchClear(list);
          dispatchPush(list, row(0));
          dispatchPush(list, row(1));
        }),
    ],
  ] as const)('%s leaves the published state of a fresh load', (_, arrange) => {
    arrangeAgainstFresh(4, arrange);
  });
});
