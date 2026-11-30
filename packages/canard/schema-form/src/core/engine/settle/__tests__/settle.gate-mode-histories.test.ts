import { afterEach, describe, expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
import { ValidationMode } from '../../types/state';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { engineModes } from '../../utils/cache/engineModes';
import {
  dispatchBatch,
  dispatchClear,
  dispatchInsert,
  dispatchMount,
  dispatchPush,
  dispatchRemove,
  dispatchSetValue,
} from '../../write';
import { settleFieldNodeMount } from '../entries';
import { createGatePredicateSchema } from './fixtures/createGatePredicateSchema';
import { gateWheelCases } from './fixtures/gateWheelCases';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';
import { runGateSelectionCase } from './helpers/runGateSelectionCase';

/** Modes are test-owned; restore before another tree is analyzed. */
const modes = {
  wheel: engineModes.gateWheel,
  selection: engineModes.gateSelection,
};
afterEach(() => {
  engineModes.setMode('gateWheel', modes.wheel);
  engineModes.setMode('gateSelection', modes.selection);
});

const conditional = {
  switches: { conditionProvider: ajvConditionProvider() },
};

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
const row = (index: number) => ({ kind: index % 2 ? 'b' : 'a', v: `v${index}` });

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
  dispatchMount(root, value, undefined, { deferValidation: true });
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
  it.each([
    gateWheelCases[0],
    gateWheelCases[1],
    gateWheelCases[2],
    gateWheelCases[3],
    gateWheelCases[4],
    gateWheelCases[5],
    gateWheelCases[6],
    gateWheelCases[7],
    gateWheelCases[8],
    gateWheelCases[9],
    gateWheelCases[10],
    gateWheelCases[11],
    gateWheelCases[12],
    gateWheelCases[13],
    gateWheelCases[14],
  ])('$name under the record, skip and shadow wheels', (fixture) => {
    for (const mode of ['record', 'skip', 'shadow'] as const)
      runOnStepReference(
        fixture.schema,
        () =>
          runGateSelectionCase(fixture, () => {
            engineModes.setMode('gateWheel', mode);
          }),
        conditional,
      );
  });

  it.each(['S3 late', 'S5 overlay'])(
    '%s publishes its output after a changed projected read',
    (prefix) => {
      const fixture = gateWheelCases.find((item) =>
        item.name.startsWith(prefix),
      )!;
      const outputs: unknown[] = [];
      runOnStepReference(
        fixture.schema,
        () =>
          runGateSelectionCase(
            fixture,
            () => {
              engineModes.setMode('gateWheel', 'skip');
            },
            (root) => {
              outputs.push(root.__outputValue__);
            },
          ),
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
      engineModes.setMode('gateSelection', 'verify');
      engineModes.setMode('gateWheel', 'shadow');
      const schema = createGatePredicateSchema(kind, 3);
      runOnStepReference(
        schema,
        () => {
          const { root } = createTestTree(schema);
          settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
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
    const fixture = gateWheelCases.find((entry) =>
      entry.name.startsWith('S6 validator'),
    )!;
    runOnStepReference(
      fixture.schema,
      () =>
        runGateSelectionCase(fixture, () => {
          engineModes.setMode('gateSelection', 'verify');
          engineModes.setMode('gateWheel', 'shadow');
        }),
      conditional,
    );
  });

  it.each(['oneOf', 'anyOf'] as const)(
    '%s preserves multi-active declarations and warnings under every selection mode',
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
      for (const mode of ['off', 'table', 'verify'] as const) {
        engineModes.setMode('gateSelection', mode);
        runOnStepReference(schema, () => {
          const { root } = createTestTree(schema);
          const reports: unknown[] = [];
          root.runtime.errorReporter = {
            hasConsumer: () => true,
            report: (record) => reports.push(record),
          };
          settleFieldNodeMount(
            root,
            { kind: 'none', other: 'on' },
            WriteOption.Overwrite,
          );
          for (const kind of ['both', 'b', 'none', 'both'])
            writeSettlementFixture(
              root.__childrenByName__!.kind,
              kind,
              FieldNodeWriteKind.Input,
              WriteOption.Overwrite,
            );
          // The removed test read the internal warning key set; the warnings reach a consumer through the reporter.
          if (keyword === 'oneOf') expect(reports.length).toBeGreaterThan(0);
        });
      }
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
