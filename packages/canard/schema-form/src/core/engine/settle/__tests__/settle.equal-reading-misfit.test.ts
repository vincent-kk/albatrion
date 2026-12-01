import { expect, it, vi } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

// MODEL.md, How a write is judged.
it('A write structurally equal to its working value is dropped before it changes a source, a retention record, a mark, an event or an invalidation', () => {
  for (const [schema, rejected, reading, recovery] of [
    [{ type: 'array', items: { type: 'string' } }, 'ab', [], ['accepted']],
    [{ type: 'number' }, 'x', undefined, 7],
  ] as const) {
    const { root } = mountPublicTree(schema, rejected);
    expect([root.source, root.value, root.outputValue, root.isMisfit]).toEqual([
      rejected,
      reading,
      reading,
      true,
    ]);
    const listener = vi.fn();
    const unsubscribe = root.subscribe(listener);
    const revision = root.revision();

    root.setValue(reading);
    expect([root.source, root.value, root.outputValue, root.isMisfit]).toEqual([
      rejected,
      reading,
      reading,
      true,
    ]);
    expect(listener).not.toHaveBeenCalled();
    expect(root.revision()).toBe(revision);

    root.setValue(recovery);
    expect([root.source, root.value, root.outputValue, root.isMisfit]).toEqual([
      recovery,
      recovery,
      recovery,
      false,
    ]);
    unsubscribe();
  }
});
