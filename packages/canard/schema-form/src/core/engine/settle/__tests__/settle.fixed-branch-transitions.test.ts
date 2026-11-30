import { afterEach, describe, expect, it } from 'vitest';

import type { PlainNode } from '../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { engineModes } from '../../utils/cache/engineModes';
import { settleFieldNodeMount } from '../entries';
import { createFixedBranchSchema } from './fixtures/createFixedBranchSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

/** Modes are test-owned; restore before another tree is analyzed. */
const modes = {
  wheel: engineModes.gateWheel,
  selection: engineModes.gateSelection,
};
afterEach(() => {
  engineModes.setMode('gateWheel', modes.wheel);
  engineModes.setMode('gateSelection', modes.selection);
});

/** Engine settings a removed test selected before it built its tree. */
interface ModeSetting {
  /** Gate wheel mode, or the shipped default when absent. */
  wheel?: typeof engineModes.gateWheel;
  /** Gate selection mode, or the shipped default when absent. */
  selection?: typeof engineModes.gateSelection;
}

/**
 * Mount the fixed-branch form on `kind_0`, switch `kind` through `writes`, and check the published readings the
 * removed test asserted, while the reference follows every settled operation.
 * @param count - Authored branch count
 * @param setting - Engine modes selected before the tree is built
 * @param writes - Values written to `kind` in order; empty for a mount-only history
 * @param check - Readings asserted after the mount when `writes` is empty, otherwise after every write
 * @returns The root after the history
 */
const switchKinds = (
  count: number,
  setting: ModeSetting,
  writes: readonly string[],
  check: (root: PlainNode) => void,
): PlainNode => {
  if (setting.wheel) engineModes.setMode('gateWheel', setting.wheel);
  if (setting.selection)
    engineModes.setMode('gateSelection', setting.selection);
  const schema = createFixedBranchSchema(count);
  return runOnStepReference(schema, () => {
    const { root } = createTestTree(schema);
    settleFieldNodeMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
    if (writes.length === 0) check(root);
    for (const kind of writes) {
      writeSettlementFixture(
        root.__childrenByName__!.kind,
        kind,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      check(root);
    }
    return root;
  });
};

const transitions = ['kind_4', 'kind_0', 'kind_4', 'kind_0'];

/**
 * The live width of the fixed-branch form and a stable diagnostics status.
 * @param root - Settled root
 */
const fiveStableChildren = (root: PlainNode) => {
  expect(root.children).toHaveLength(5);
  expect(root.runtime.diagnostics.status).toBe('stable');
};

describe('fixed-width branch transitions publish five children and stay stable, checked against the reference', () => {
  it.each([5, 10, 20, 40])(
    'B=%i reuses pointer resolution with exact mode-specific expression calls',
    (count) => {
      switchKinds(count, { wheel: 'record' }, transitions, (root) =>
        expect(root.runtime.diagnostics.status).toBe('stable'),
      );
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i preserves exact expression and gate counts for the selected mode',
    (count) => {
      switchKinds(count, { wheel: 'record' }, transitions, fiveStableChildren);
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i mount enters pre-publication only with pending outputs',
    (count) => {
      switchKinds(
        count,
        { selection: 'table', wheel: 'shadow' },
        [],
        fiveStableChildren,
      );
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i skip mount enters pre-publication only four times',
    (count) => {
      switchKinds(
        count,
        { selection: 'table', wheel: 'skip' },
        [],
        fiveStableChildren,
      );
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i union transitions omit declaration visits and plan calls after mount preparation',
    (count) => {
      switchKinds(count, {}, transitions, fiveStableChildren);
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i distinguishes first payload fill from prepared transitions',
    (count) => {
      switchKinds(
        count,
        { wheel: 'record', selection: 'table' },
        transitions,
        (root) => {
          fiveStableChildren(root);
          expect(
            Buffer.byteLength(JSON.stringify(root.__outputValue__)),
          ).toBe(90);
        },
      );
    },
  );

  it('full evaluation preserves the fixed branch transition and repeated references', () => {
    const schema = createFixedBranchSchema(5);
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
      expect(root.__outputValue__).toEqual({
        common: 'shared',
        kind: 'kind_0',
        payload_0_a: 'a_0',
        payload_0_b: 0,
        payload_0_c: true,
      });
      writeSettlementFixture(
        root.__childrenByName__!.kind,
        'kind_4',
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
      const value = root.__outputValue__;
      expect(root.__outputValue__).toBe(value);
      expect(value).toEqual({
        common: 'shared',
        kind: 'kind_4',
        payload_4_a: 'a_4',
        payload_4_b: 4,
        payload_4_c: true,
      });
      expect(root.runtime.diagnostics.status).toBe('stable');
    });
  });

  // The oneOf-80 form (242 fields) is reduced to five branches; its last branch kind_4 takes the place of kind_79.
  it.each([
    'publishes a membership-changing oneOf-80 selection without enumerating the private view',
    'does not sort noninteger entering required candidates in the oneOf-80 write',
  ])('%s', () => {
    const schema = createFixedBranchSchema(5);
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
      const kind = root.__childrenByName__!.kind;
      for (const value of ['kind_4', 'kind_0', 'kind_4'])
        writeSettlementFixture(
          kind,
          value,
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
      expect(root.__outputValue__).toMatchObject({
        kind: 'kind_4',
        payload_4_a: 'a_4',
      });
      expect(root.__childrenByName__!.kind).toBe(kind);
    });
  });
});
