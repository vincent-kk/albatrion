import type { Projection } from '../project';
import type { Field, FlagControl, Flags } from '../types';

/**
 * Combine each live field's selected flag controls into its reading's `flags`.
 * A control whose equation threw, was blocked or was not evaluated contributes nothing.
 * @param projection - Final projection of the Solve; its live readings receive `flags`.
 * @param fields - Layout whose fields are read.
 * @param results - Successful equation results by target slot and the control the target selects.
 */
export function publishFlags(
  projection: Projection,
  fields: readonly Field[],
  results: ReadonlyMap<number, ReadonlyMap<FlagControl, boolean>>,
): void {
  for (const { slot } of fields) {
    const reading = projection.bySlot.get(slot.id);
    if (!reading?.isLive) continue;
    const selected = projection.selected.get(slot.id);
    const controls = selected?.flags ?? [];
    const isSchemaReadOnly = selected?.schema?.readOnly === true;
    if (controls.length === 0 && !isSchemaReadOnly) continue;
    const flags: Flags = {
      visible: true,
      readOnly: isSchemaReadOnly,
      disabled: false,
    };
    for (const control of controls) {
      const value =
        'value' in control ? control.value : results.get(slot.id)?.get(control);
      if (value === undefined) continue;
      if (control.key === 'visible') flags.visible &&= value;
      else flags[control.key] ||= value;
    }
    reading.flags = flags;
  }
}
