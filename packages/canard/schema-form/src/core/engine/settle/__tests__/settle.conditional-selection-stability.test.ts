import { afterEach, describe, expect, it } from 'vitest';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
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

const ifThen: BlueprintSchema = {
  type: 'object',
  properties: { kind: { type: 'string' } },
  if: { properties: { kind: { const: 'on' } }, required: ['kind'] },
  then: { properties: { detail: { type: 'string', default: 'shown' } } },
};

/**
 * Mount the `if`/`then` form on `kind: 'off'` and write `kind` in order, with or without automatic writes, while the
 * reference follows every settled operation.
 * @param disabled - Whether the operations disable automatic writes
 * @param kinds - Values written to `kind`
 * @returns The root after the writes
 */
const writeKinds = (disabled: boolean, kinds: readonly string[]) => {
  const option =
    WriteOption.Overwrite | (disabled ? WriteOption.DisableAutomaticWrites : 0);
  return runOnStepReference(
    ifThen,
    () => {
      const { root } = createTestTree(ifThen);
      settleFieldNodeMount(root, { kind: 'off' }, option);
      for (const kind of kinds)
        writeSettlementFixture(
          root.__childrenByName__!.kind,
          kind,
          FieldNodeWriteKind.Input,
          option,
        );
      return root;
    },
    { switches: { conditionProvider: ajvConditionProvider() } },
  );
};

describe('conditional child selection stays stable through public writes', () => {
  it.each([false, true])(
    'if-then with automatic writes disabled=%s never prepares a plan',
    (disabled) => {
      const root = writeKinds(disabled, ['on', 'off', 'on']);
      expect(root.runtime.diagnostics.status).toBe('stable');
    },
  );

  it.each([false, true])(
    'if-then with automatic writes disabled=%s enters the plan function only on the first write and pre-publication never',
    (disabled) => {
      const root = writeKinds(disabled, ['on', 'off', 'on', 'off', 'on']);
      expect(root.children!.map((child) => child.path)).toEqual([
        '/kind',
        '/detail',
      ]);
      expect(root.runtime.diagnostics.status).toBe('stable');
    },
  );

  it('a single union branch never prepares a plan', () => {
    const schema = createFixedBranchSchema(1);
    runOnStepReference(schema, () => {
      const { root } = createTestTree(schema);
      settleFieldNodeMount(root, { kind: 'kind_0' }, WriteOption.Overwrite);
      for (const kind of ['absent', 'kind_0', 'absent'])
        writeSettlementFixture(
          root.__childrenByName__!.kind,
          kind,
          FieldNodeWriteKind.Input,
          WriteOption.Overwrite,
        );
      expect(root.runtime.diagnostics.status).toBe('stable');
    });
  });

  // The 80-branch row is reduced to the 5-branch fixed form; the loaded output names branch 0 in both.
  it.each(['off', 'verify'] as const)(
    'N=5 retains the mount output with the selection table %s',
    (mode) => {
      engineModes.setMode('gateWheel', 'skip');
      engineModes.setMode('gateSelection', mode);
      const schema = createFixedBranchSchema(5);
      runOnStepReference(schema, () => {
        const { root } = createTestTree(schema);
        settleFieldNodeMount(root, undefined, WriteOption.Overwrite);
        expect(root.__outputValue__).toEqual({
          common: 'shared',
          kind: 'kind_0',
          payload_0_a: 'a_0',
          payload_0_b: 0,
          payload_0_c: true,
        });
      });
    },
  );
});
