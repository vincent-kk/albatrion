import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { getItemEntries } from '../../../../blueprint';
import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { SUPPLIED_RECURSIVE_DEPTH } from '../../../utils/loadProtection/suppliedRecursiveDepth';

/** Caller data after suppressing input that would expand a declared recursive shape too far. */
export interface BoundedInput {
  /** Same raw caller data up to the supported depth. */
  readonly value: ModelValue;
  /** First declared address whose new creation exceeds the implementation bound. */
  readonly refusedPath?: FieldPath;
}

/**
 * Bound declared recursive positions before installation or source copying can inspect deeper input.
 * @param template - Current declared source binding
 * @param value - Supplied raw value, including its original own keys
 * @param path - Absolute model address of this binding
 * @returns Original value when unchanged, or its supported prefix and first refused address
 */
export function boundSuppliedInput(
  template: BlueprintNode,
  value: ModelValue,
  path: FieldPath = [],
): BoundedInput {
  if (path.length > SUPPLIED_RECURSIVE_DEPTH)
    return { value: undefined, refusedPath: path };
  if (
    template.strategy === 'terminal' &&
    !template.materializeChildren &&
    template.childEntries.length === 0 &&
    !template.item &&
    !template.prefixItems
  )
    return { value };
  if (isArray(value)) {
    let bounded: ModelValue[] | undefined;
    let refusedPath: FieldPath | undefined;
    for (let index = 0; index < value.length; index++) {
      if (!hasOwnProperty(value, index)) continue;
      const item = getItemEntries(template, index)[0]?.node;
      if (!item) continue;
      const child = boundSuppliedInput(item, value[index], [...path, index]);
      if (!child.refusedPath) continue;
      refusedPath ??= child.refusedPath;
      bounded ??= value.slice();
      bounded[index] = child.value;
    }
    return { value: bounded ?? value, refusedPath };
  }
  if (!isPlainObject<Readonly<Record<string, ModelValue>>>(value))
    return { value };
  template.materializeChildren?.();
  let bounded: Record<string, ModelValue> | undefined;
  let refusedPath: FieldPath | undefined;
  for (const { name, node } of template.childEntries) {
    if (!hasOwnProperty(value, name) || node.kind === 'virtual') continue;
    const child = boundSuppliedInput(node, value[name], [...path, name]);
    if (!child.refusedPath) continue;
    refusedPath ??= child.refusedPath;
    bounded ??= Object.fromEntries(
      Object.getOwnPropertyNames(value).map((key) => [key, value[key]]),
    );
    Object.defineProperty(bounded, name, {
      value: child.value,
      configurable: true,
      writable: true,
      enumerable: true,
    });
  }
  return { value: bounded ?? value, refusedPath };
}
