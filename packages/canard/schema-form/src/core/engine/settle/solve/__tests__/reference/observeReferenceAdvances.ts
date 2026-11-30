import { equals } from '@winglet/common-utils/object';

import { keptSource } from '../../../../__tests__/step-reference/keptSource';
import type { Projection } from '../../../../__tests__/step-reference/project';
import { selectedContainer } from '../../../../__tests__/step-reference/selectedContainer';
import type { Field, State } from '../../../../__tests__/step-reference/types';

/**
 * Give formula changes the same path-keyed shape as the engine's advance list. The reference's
 * `advanceDerived` installs in parent-first order and writes every live derived leaf's reading
 * after its ancestors, so a field below an installed ancestor value advances its own reading.
 * @param layout - Final bound occurrences from the reference solve, parent first
 * @param state - Fixed incoming formula comparison keys
 * @param projection - Registers from the last complete reference sweep
 * @returns Advances for new keys, effective proposals and cleared expired keys
 */
export const observeReferenceAdvances = (
  layout: readonly Field[],
  state: State,
  projection: Projection,
) => {
  const results: [string, { key: unknown; value?: unknown }][] = [];
  const installed: string[] = [];
  for (const field of layout) {
    const { slot, path } = field;
    const reading = projection.bySlot.get(slot.id);
    const previous = state.memory.keys.get(slot.id);
    const computed = reading?.isLive
      ? projection.computed.get(slot.id)
      : undefined;
    if (computed?.didThrow) continue;
    if (!computed) {
      if (previous) results.push([path, { key: undefined }]);
      continue;
    }
    const declaration = projection.selected.get(slot.id)?.derived?.expression
      .schemaPath;
    const source = keptSource(slot, false, selectedContainer(reading?.types));
    const isBelowInstalled = installed.some((ancestor) =>
      path.startsWith(ancestor + '/'),
    );
    const value =
      isBelowInstalled || (computed.isFormula && !equals(source, computed.value))
        ? computed.value
        : undefined;
    if (value !== undefined) installed.push(path);
    if (!equals(previous, computed.key) || value !== undefined) {
      results.push([
        path,
        {
          key: { declaration, inputs: computed.key.inputs },
          ...(value !== undefined && { value }),
        },
      ]);
    }
  }
  return Object.fromEntries(results);
};
