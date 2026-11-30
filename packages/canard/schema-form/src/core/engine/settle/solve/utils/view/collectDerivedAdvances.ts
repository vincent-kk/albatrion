import { equals } from '@winglet/common-utils/object';

import type { InstanceId } from '../../../types/address';
import type { DerivedAdvance, SolveInput } from '../../../types/solve';
import type { DerivedResult } from '../../types/derivedResult';
import type { ProjectedField } from '../../types/projectedField';
import { readSelectedControl } from '../selection/readSelectedControl';

/**
 * Return only the changes to held keys and sources made by the complete solution, ancestors first.
 * A field below an ancestor whose value is installed returns its own reading as well, since that
 * install replaces the field's source with the ancestor's base value.
 * @param input - Incoming working keys and prior liveness
 * @param root - Final selected and published fields
 * @param computed - Formula registers indexed by the addressed source slot
 * @param instances - Canonical lifetime bindings including unpublished fields
 * @returns Changes the operation may apply after a successful solve, in that order
 */
export const collectDerivedAdvances = (
  input: SolveInput,
  root: ProjectedField,
  computed: ReadonlyMap<string, DerivedResult>,
  instances: ReadonlyMap<string, InstanceId>,
): DerivedAdvance[] => {
  const advances: DerivedAdvance[] = [];
  const visited = new Set<InstanceId>();
  const overwritten = new Set<ProjectedField>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    if (overwritten.has(field))
      for (const child of field.children) overwritten.add(child);
    const instance = instances.get(field.source.slot);
    if (instance === undefined || visited.has(instance) || !field.isLive)
      continue;
    visited.add(instance);
    const previous = input.memory.get(instance)?.derivedKey;
    const result = computed.get(field.source.slot);
    if (
      result?.key.declaration !==
        readSelectedControl(field.selected, 'derived')?.schemaPath ||
      result === undefined
    ) {
      if (previous !== undefined) advances.push({ instance, key: undefined });
      continue;
    }
    if (result.evaluation?.error !== undefined) continue;
    const value =
      overwritten.has(field) ||
      (result.isFormula && !equals(field.held, result.value))
        ? result.value
        : undefined;
    if (value !== undefined)
      for (const child of field.children) overwritten.add(child);
    if (!equals(previous, result.key) || value !== undefined)
      advances.push({
        instance,
        key: result.key,
        ...(value === undefined ? {} : { value }),
      });
  }
  for (const instance of input.previouslyLiveInstances)
    if (
      !visited.has(instance) &&
      input.memory.get(instance)?.derivedKey !== undefined
    )
      advances.push({ instance, key: undefined });
  return advances;
};
