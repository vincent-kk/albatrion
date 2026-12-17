import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import {
  dispatchBatch,
  dispatchMount,
  dispatchResetSubtree,
  dispatchValidate,
} from '@/schema-form/core/engine/processes/dispatch';

// filid:contract validation-lifetime
describe('subtree load validation scope', () => {
  it('18C-101 EVENT-072 requests only the loaded subtree after the root verdict outside and inside batch', async () => {
    // This fixture injects private warning and misfit state into one shipping tree.
    const { root, runtime } = createDispatchTree(
      {
        type: 'object',
        properties: {
          a: { type: 'string' },
          b: { type: 'string' },
        },
      },
      { a: 'A', b: 'B' },
    );
    dispatchMount(root, { a: 'A', b: 'B' });
    runtime.validationMode = ValidationMode.OnChange;
    await dispatchValidate(root);
    runtime.warningKeys = new Set(['other-subtree-warning']);
    runtime.misfitPaths.add('/b');
    const before = runtime.validationStamp ?? 0;
    const a = root.__childrenByName__?.a ?? root;
    const b = root.__childrenByName__?.b ?? root;
    const bValue = b.__outputValue__;
    dispatchResetSubtree(a);
    expect(runtime.validationStamp).toBe(before + 1);
    expect(runtime.validationPendingTargets?.has(a)).toBe(true);
    expect(runtime.validationPendingTargets?.has(root)).toBe(false);
    dispatchBatch(root, () => {
      dispatchResetSubtree(a);
      expect(a.__outputValue__).toBe('A');
      expect(runtime.validationStamp).toBe(before + 1);
    });
    expect(runtime.validationStamp).toBe(before + 2);
    expect(runtime.validationPendingTargets?.has(a)).toBe(true);
    expect(runtime.validationPendingTargets?.has(root)).toBe(false);
    expect(b.__outputValue__).toBe(bValue);
    expect(runtime.warningKeys).toEqual(new Set(['other-subtree-warning']));
    expect(runtime.misfitPaths.has('/b')).toBe(true);
  });
});
