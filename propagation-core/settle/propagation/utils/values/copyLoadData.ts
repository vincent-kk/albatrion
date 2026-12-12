import type { ModelLeaf, ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import { isRecord } from './isRecord';
import { setOwnKey } from './setOwnKey';

/**
 * Copy load data as the original the form keeps (MODEL 407: "The original remains the supplied load data"): plain
 * objects and arrays are copied, every own enumerable key kept, a key supplied as `undefined` included; any other
 * value is a model leaf kept by reference, as the product's caller-input copy reads it (`copyCallerInput.ts:36-38`).
 * @param v - The load data as the caller supplied it, acyclic (checked on entry).
 * @returns The copy, typed as the product types caller data copied on entry.
 */
export function copyLoadData(v: unknown): ModelValue {
  if (Array.isArray(v)) return v.map((item: unknown) => copyLoadData(item));
  if (!isRecord(v)) return isModelLeaf(v) ? v : undefined;
  const out: Record<string, ModelValue> = {};
  for (const [key, value] of Object.entries(v)) setOwnKey(out, key, copyLoadData(value));
  return out;
}

/** Whether a value is neither an array nor a plain object: it has no model children and is kept by identity. */
function isModelLeaf(v: unknown): v is ModelLeaf {
  return !Array.isArray(v) && !isRecord(v);
}
