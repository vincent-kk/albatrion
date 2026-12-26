import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchMount, dispatchWriteInput } from '../../dispatch';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';

afterEach(() => vi.restoreAllMocks());

describe('direct child ownership at an exit', () => {
  it('preserves the source and delivery through exit and reentry', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: { flag: { type: 'boolean' }, probe: { type: 'number' } },
      allOf: [0, 1].map(() => ({
        controls: { active: './flag' },
        properties: { secret: { type: 'string' } },
      })),
    };
    const { root } = createDispatchTree(schema);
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
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(true);
    expect(changed.mock.calls.map(([value]) => value)).toEqual([
      { flag: false, probe: -1 },
    ]);
    dispatchWriteInput(root.__childrenByName__!.flag, true);
    expect(root.__childrenByName__!.secret.source).toBe('S');
  });
});
