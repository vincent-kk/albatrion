import { describe, expect, it } from 'vitest';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeMount } from '../processes/translate';
import { createFixedBranchSchema } from './fixtures/createFixedBranchSchema';
import { runOnStepReference } from './fixtures/runOnStepReference';

/**
 * Mount the fixed-branch form on `kind_0`, switch `kind` through `writes`, and check the published readings the
 * removed test asserted, while the reference follows every settled operation.
 * @param count - Authored branch count
 * @param writes - Values written to `kind` in order; empty for a mount-only history
 * @param check - Readings asserted after the mount when `writes` is empty, otherwise after every write
 * @returns The root after the history
 */
const switchKinds = (
  count: number,
  writes: readonly string[],
  check: (root: PlainNode) => void,
): PlainNode => {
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
      switchKinds(count, transitions, (root) =>
        expect(root.runtime.diagnostics.status).toBe('stable'),
      );
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i preserves exact expression and gate counts for the selected mode',
    (count) => {
      switchKinds(count, transitions, fiveStableChildren);
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i mount enters pre-publication only with pending outputs',
    (count) => {
      switchKinds(count, [], fiveStableChildren);
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i skip mount enters pre-publication only four times',
    (count) => {
      switchKinds(count, [], fiveStableChildren);
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i union transitions omit declaration visits and plan calls after mount preparation',
    (count) => {
      switchKinds(count, transitions, fiveStableChildren);
    },
  );

  it.each([5, 10, 20, 40])(
    'B=%i distinguishes first payload fill from prepared transitions',
    (count) => {
      switchKinds(count, transitions, (root) => {
        fiveStableChildren(root);
        expect(Buffer.byteLength(JSON.stringify(root.__outputValue__))).toBe(
          90,
        );
      });
    },
  );
});
