import { afterEach, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../structures/blueprint';
import * as records from '../structures/record';
import { dispatchMount, readFieldNodeRevision } from '../processes/dispatch';
import { createDispatchTree } from './fixtures/createDispatchTree';

const counts = vi.hoisted(() => ({ constructors: 0 }));
vi.mock('../structures/record', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../structures/record')>();
  return {
    ...actual,
    FieldNodeRevisionLedger: class extends actual.FieldNodeRevisionLedger {
      constructor(previous: Readonly<Record<number, number>>, mask: number) {
        counts.constructors++;
        super(previous, mask);
      }
    },
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  counts.constructors = 0;
});

it.each([100, 1000])(
  'omits unobserved mount envelopes for %i children without losing revisions',
  (count) => {
    const properties: Record<string, BlueprintSchema> = {};
    const input: Record<string, number> = {};
    for (let index = 0; index < count; index++) {
      properties['k' + index] = { type: 'number' };
      input['k' + index] = index;
    }
    const { root } = createDispatchTree({ type: 'object', properties });
    const marks = vi.spyOn(records, 'markFieldNodeEvent');
    dispatchMount(root, input, undefined, { deferValidation: true });
    expect(marks).toHaveBeenCalledTimes(0);
    expect(root.runtime.deliveries?.size).toBe(0);
    expect(root.__value__).toEqual(input);
    for (const node of [root, ...root.children!]) {
      expect(
        readFieldNodeRevision(node, records.FieldNodeEventType.UpdateValue),
      ).toBe(1);
      expect(
        readFieldNodeRevision(node, records.FieldNodeEventType.RequestRefresh),
      ).toBe(0);
      expect(node.__pendingRevisionMask__).toBe(0);
    }
  },
);
