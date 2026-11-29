import { isRecord } from '../isRecord';
import { keptSource } from '../keptSource';
import { listFields } from '../listFields';
import type { Result, Template } from '../types';

/**
 * Restore omitted kept sources to a copy of live output for a diagnostic load.
 * @param template - Schema compiled with the original declaration order.
 * @param original - Commit whose hidden raw inputs might affect a fresh load.
 * @returns Counterfactual input, or undefined when no kept source can be restored.
 */
export function withHiddenSources(
  template: Template,
  original: Result,
): unknown {
  const output: unknown = structuredClone(original.readings.get('')?.output);
  let hasHidden = false;
  for (const field of listFields(template, original.state.sources)) {
    const reading = original.readings.get(field.path);
    const parent = field.parent && original.readings.get(field.parent.path);
    if (
      !reading ||
      reading.instance !== field.slot.instance ||
      reading.isLive ||
      !parent?.isLive ||
      parent.instance !== field.parent?.slot.instance
    )
      continue;
    const source = keptSource(field.slot, true);
    if (source === undefined) continue;
    let owner = output;
    for (const part of field.address.slice(0, -1))
      owner =
        isRecord(owner) || Array.isArray(owner)
          ? Reflect.get(owner, part)
          : undefined;
    if (!isRecord(owner) && !Array.isArray(owner)) continue;
    Object.defineProperty(owner, field.name, {
      value: structuredClone(source),
      enumerable: true,
      configurable: true,
      writable: true,
    });
    hasHidden = true;
  }
  return hasHidden ? output : undefined;
}
