import { afterEach, describe, expect, it, vi } from 'vitest';

import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';
import {
  dispatchClear,
  dispatchMount,
  subscribeFieldNode,
} from '@/schema-form/core/engine/processes/dispatch';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-array-clear
describe('clear empties the host by host prefix with positional detached reads', () => {
  it('delivers only the host and its ancestors and retires every removed node without a delivery', () => {
    const { root } = createDispatchTree({
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' } },
          },
        },
      },
    });
    root.runtime.validationMode = 0;
    dispatchMount(
      root,
      { list: [{ name: 'a' }, { name: 'b' }] },
      WriteOption.Overwrite,
      { deferValidation: true },
    );
    const host = root.children![0];
    const former = host.children!.flatMap((item) => [item, ...item.children!]);
    const ledgers = former.map((node) => ({ ...node.__revisionLedger__ }));
    const delivered: [string, number][] = [];
    for (const node of [root, host, ...former])
      subscribeFieldNode(node, (event) => {
        delivered.push([node.path, event.type]);
      });
    dispatchClear(host);
    expect(delivered).toEqual([
      [
        '',
        FieldNodeEventType.UpdateValue | FieldNodeEventType.RequestRefresh,
      ],
      [
        '/list',
        FieldNodeEventType.UpdateValue |
          FieldNodeEventType.UpdateChildren |
          FieldNodeEventType.RequestRefresh,
      ],
    ]);
    expect(host.__value__).toEqual([]);
    for (let index = 0; index < former.length; index++) {
      const node = former[index];
      expect(node.isDetached).toBe(true);
      expect(node.isActive).toBe(false);
      expect(node.__pendingDelivery__).toBeUndefined();
      expect(node.__pendingRevisionMask__).toBe(0);
      expect({ ...node.__revisionLedger__ }).toEqual(ledgers[index]);
    }
    expect(former[0].__detachedReads__?.defaultValue).toEqual({
      name: 'a',
    });
    expect(former[1].__detachedReads__?.defaultValue).toBe('a');
    expect(former[2].__detachedReads__?.defaultValue).toEqual({
      name: 'b',
    });
  });
});
