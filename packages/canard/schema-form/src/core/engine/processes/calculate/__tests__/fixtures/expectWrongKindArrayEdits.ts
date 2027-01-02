import { expect } from 'vitest';

import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { dispatchMount, dispatchSetValue } from '../../../dispatch';
import { readFieldNodeIsMisfit } from '../../processes/reflect';
import { runOnStepReference } from './runOnStepReference';

/**
 * Exercise array edits around a whole write that clears a misfit item and installs a scalar host.
 * @param input - Nonempty numeric array loaded before the first item is made a misfit
 * @param editArray - Check an edit that preserves the original first item
 * @param editScalar - Check a verb's behavior with the array contents cleared by a null write
 * @param childNames - Addresses of new children admitted by that verb
 */
export function expectWrongKindArrayEdits(
  input: number[],
  editArray: (root: DispatchTestNode) => void,
  editScalar: (root: DispatchTestNode) => void,
  childNames: readonly string[],
): void {
  const schema: BlueprintSchema = { type: 'array', items: { type: 'number' } };
  runOnStepReference(schema, () => {
    const { root } = createDispatchTree(schema);
    dispatchMount(root, input);
    const first = root.children![0];
    dispatchSetValue(first, 'text');
    expect(readFieldNodeIsMisfit(first)).toBe(true);
    editArray(root);
    expect(root.children?.[0]).toBe(first);
    expect(readFieldNodeIsMisfit(first)).toBe(true);

    dispatchSetValue(root, null);
    expect(root.__outputValue__).toBeUndefined();
    expect(first.isDetached).toBe(true);
    expect(first.__value__).toBe(undefined);
    expect(readFieldNodeIsMisfit(first)).toBe(true);
    expect(root.runtime.misfitPaths.has('/0')).toBe(false);
    expect(root.children).toStrictEqual([]);
    editScalar(root);
    expect(root.children?.map(({ name }) => name)).toStrictEqual(childNames);
    expect(root.children).not.toContain(first);
  });
}
