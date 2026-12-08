// Frozen for judge W from src/core/engine/settle/utils/loadProtection/boundSuppliedInput.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { getItemEntries } from '../../../blueprint/utils/itemEntry/getItemEntries';
import type { BlueprintNode } from '@/schema-form/core/engine/blueprint';
import type { FieldPath } from '@/schema-form/core/engine/settle/types/address';
import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { isPlainValueObject } from '../readings/isPlainValueObject';
import { hasRecursiveInputLayout } from './hasRecursiveInputLayout';
import { isSuppliedDepthAdmitted } from './suppliedRecursiveDepth';

/** Supplied data with the oversized part of a declared recursive shape removed. */
export interface BoundedInput {
  /** Same raw data up to the supported depth. */
  readonly value: ModelValue;
  /** First declared address whose new creation exceeds the implementation bound. */
  readonly refusedPath?: FieldPath;
}

/**
 * Bound declared recursive positions before installation or source copying can inspect deeper input.
 * @param template - Current declared source binding
 * @param value - Supplied raw value, including its original own keys
 * @param path - Absolute model address of this binding
 * @param recursiveOnly - Skip traversing automatic payloads whose layout cannot expand recursively
 * @returns Original value when unchanged, or its supported prefix and first refused address
 */
export function boundSuppliedInput(
  template: BlueprintNode,
  value: ModelValue,
  path: FieldPath = [],
  recursiveOnly = false,
): BoundedInput {
  if (!isSuppliedDepthAdmitted(path.length))
    return { value: undefined, refusedPath: path };
  if (
    !template.materializeChildren &&
    template.childEntries.length === 0 &&
    !template.item &&
    !template.prefixItems
  )
    return { value };
  const isList = isArray(value);
  if (!isList && !isPlainValueObject(value)) return { value };
  if (recursiveOnly && !hasRecursiveInputLayout(template)) return { value };
  if (isList) {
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
