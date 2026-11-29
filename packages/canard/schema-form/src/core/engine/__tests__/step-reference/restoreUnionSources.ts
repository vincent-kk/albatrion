import { isRecord } from './isRecord';
import { listFields } from './listFields';
import type { Reading, Result, Template, Value } from './types';

/**
 * Restore selected live union sources to a copy of the committed output.
 * @param template - Schema compiled for this commit.
 * @param result - Commit supplying the live output and its stored sources.
 * @param select - Additional criterion for a live union source to be restored.
 * @returns Reload input and whether a source was restored at a reachable path.
 */
export function restoreUnionSources(
  template: Template,
  result: Result,
  select: (reading: Reading) => boolean = () => true,
): { value: Value; hasRestored: boolean } {
  let value: Value = structuredClone(result.readings.get('')?.output);
  let hasRestored = false;
  for (const field of listFields(template, result.state.sources)) {
    const reading = result.readings.get(field.path);
    if (!reading?.isLive || reading.keptSource === undefined || !select(reading))
      continue;
    const authoredTypes = new Set(field.template.base.types);
    for (const gate of field.parent?.template.gates ?? [])
      for (const overlay of gate.branches.flat())
        if (overlay.target === field.template)
          for (const type of overlay.facets.types ?? [])
            authoredTypes.add(type);
    if (authoredTypes.size < 2) continue;

    const source = structuredClone(reading.keptSource);
    if (field.path === '') {
      value = source;
      hasRestored = true;
    } else {
      let owner = value;
      for (const key of field.address.slice(0, -1))
        owner =
          isRecord(owner) || Array.isArray(owner)
            ? Reflect.get(owner, key)
            : undefined;
      if (isRecord(owner) || Array.isArray(owner)) {
        Reflect.set(owner, field.name, source);
        hasRestored = true;
      }
    }
  }
  return { value, hasRestored };
}
