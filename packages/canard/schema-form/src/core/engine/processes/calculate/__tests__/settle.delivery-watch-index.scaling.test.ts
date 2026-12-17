import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeSubtreeReset as resetFieldNodeSubtree } from '../processes/translate';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-delivery-watch-index
describe('44C-01 EVENT-064 watch delivery candidates', () => {
  it('skips all 1,000 unrelated watch reads, then delivers every anchor watcher', () => {
    const properties: Record<string, BlueprintSchema> = {
      x: { type: 'number' },
      anchor: { type: 'number' },
    };
    const values: Record<string, number> = { x: 0, anchor: 0 };
    for (let index = 0; index < 1_000; index++) {
      properties[`watcher${index}`] = {
        type: 'number',
        controls: {
          watch: ['../anchor'],
        },
      };
      values[`watcher${index}`] = 0;
    }
    const { root } = createTestTree({ type: 'object', properties });
    writeFieldNode(
      root,
      values,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const watchers = Object.values(root.__childrenByName__!).filter((node) =>
      node.name.startsWith('watcher'),
    );
    const before = root.runtime.commitNumber;
    expect(watchers).toHaveLength(1_000);
    expect(
      watchers.every((node) => node.__watchValues__?.commit === before),
    ).toBe(true);

    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root.__childrenByName__!.x,
      1,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      watchers.every((node) => node.__watchValues__?.commit === before),
    ).toBe(true);
    expect(
      watchers.every(
        (node) =>
          ((node.__pendingDelivery__?.type ?? 0) &
            FieldNodeEventType.UpdateControlledProperties) ===
          0,
      ),
    ).toBe(true);

    for (const node of root.runtime.deliveries ?? [])
      node.__pendingDelivery__ = undefined;
    root.runtime.deliveries?.clear();
    writeFieldNode(
      root.__childrenByName__!.anchor,
      1,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      watchers.every(
        (node) =>
          ((node.__pendingDelivery__?.type ?? 0) &
            FieldNodeEventType.UpdateControlledProperties) ===
          FieldNodeEventType.UpdateControlledProperties,
      ),
    ).toBe(true);
    expect(
      watchers.every(
        (node) => node.__watchValues__?.commit === root.runtime.commitNumber,
      ),
    ).toBe(true);
  });

  it('44C-01 skips 1,000 unrelated watchers when resetting one leaf', () => {
    const properties: Record<string, BlueprintSchema> = {
      x: { type: 'number' },
      anchor: { type: 'number' },
    };
    for (let index = 0; index < 1_000; index++)
      properties[`watcher${index}`] = {
        type: 'number',
        controls: {
          watch: ['../anchor'],
        },
      };
    const { root } = createTestTree({ type: 'object', properties });
    writeFieldNode(
      root,
      { x: 0, anchor: 0 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.x,
      5,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const watchers = Object.values(root.__childrenByName__!).filter((node) =>
      node.name.startsWith('watcher'),
    );

    resetFieldNodeSubtree(root.__childrenByName__!.x, WriteOption.Overwrite);
    expect(watchers).toHaveLength(1_000);
    expect(
      watchers.filter(
        (node) => node.__watchValues__?.commit === root.runtime.commitNumber,
      ),
    ).toHaveLength(0);
  });
});
