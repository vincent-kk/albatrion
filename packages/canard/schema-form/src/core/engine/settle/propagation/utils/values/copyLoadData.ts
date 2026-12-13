import type { ModelLeaf, ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { isRecord } from './isRecord';
import { setOwnKey } from './setOwnKey';

/**
 * Copy load data as the original the form keeps (MODEL 407: "The original remains the supplied load data"): plain
 * objects and arrays are copied, every own enumerable key kept, a key supplied as `undefined` included; any other
 * value is a model leaf kept by reference, as the product's caller-input copy reads it (`copyCallerInput.ts:36-38`).
 * @param innerValue - The load data as the caller supplied it, acyclic (checked on entry).
 * @returns The copy, typed as the product types caller data copied on entry.
 */
export function copyLoadData(innerValue: unknown): ModelValue {
  if (Array.isArray(innerValue)) return innerValue.map((item: unknown) => copyLoadData(item));
  if (!isRecord(innerValue)) return isModelLeaf(innerValue) ? innerValue : undefined;
  const out: Record<string, ModelValue> = {};
  for (const [key, value] of Object.entries(innerValue)) setOwnKey(out, key, copyLoadData(value));
  return out;
}

/** Whether a value is neither an array nor a plain object: it has no model children and is kept by identity. */
function isModelLeaf(value: unknown): value is ModelLeaf {
  return !Array.isArray(value) && !isRecord(value);
}
