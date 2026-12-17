import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchMount, dispatchWriteInput } from '../../dispatch';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';

afterEach(() => vi.restoreAllMocks());

describe('direct exit-policy child ownership', () => {
  it.each([
    {
      label: 'last fragment clears',
      fields: undefined,
      node: undefined,
      keep: false,
    },
    { label: 'fields clear', fields: true, node: undefined, keep: false },
    { label: 'node keep', fields: true, node: false, keep: true },
    { label: 'node clear', fields: false, node: true, keep: false },
  ])('preserves $label and delivery through exit and reentry', (scene) => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { flag: { type: 'boolean' }, probe: { type: 'number' } },
      controls: {
        fields:
          scene.fields === undefined
            ? []
            : [
                {
                  targets: ['secret'],
                  controls: { unsetOnInactive: scene.fields },
                },
              ],
      },
      allOf: [true, false].map((clear) => ({
        controls: {
          active: './flag',
          unsetOnInactive: clear ? './probe >= 0' : './probe < 0',
        },
        properties: {
          secret: {
            type: 'string',
            ...(scene.node === undefined
              ? {}
              : { controls: { unsetOnInactive: scene.node } }),
          },
        },
      })),
    };
    const { root } = createDispatchTree(schema);
    root.runtime.unsetOnInactive = true;
    const changed = vi.fn();
    root.runtime.onChange = changed;
    dispatchMount(root, { flag: true, probe: 0, secret: 'S' });
    changed.mockClear();
    dispatchWriteInput(root.__childrenByName__!.probe, -1);
    expect(root.__outputValue__).toEqual({
      flag: true,
      probe: -1,
      secret: 'S',
    });
    expect(changed.mock.calls.map(([value]) => value)).toEqual([
      { flag: true, probe: -1, secret: 'S' },
    ]);
    changed.mockClear();
    const old = root.__childrenByName__!.secret;
    dispatchWriteInput(root.__childrenByName__!.flag, false);
    expect(old.isDetached).toBe(true);
    expect(old.source).toBe('S');
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(
      scene.keep,
    );
    expect(changed.mock.calls.map(([value]) => value)).toEqual([
      { flag: false, probe: -1 },
    ]);
    dispatchWriteInput(root.__childrenByName__!.flag, true);
    expect(root.__childrenByName__!.secret.source).toBe(
      scene.keep ? 'S' : undefined,
    );
  });
});
