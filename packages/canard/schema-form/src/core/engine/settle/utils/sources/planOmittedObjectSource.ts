import type { SourceInstall } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';

/**
 * Decide the source left by a whole replacement that omits an object descendant.
 * @param context - Working installation and readings from the start of this step
 * @param child - Unnamed child of the replacement
 * @param wasTerminalMember - Whether the child belonged to the live terminal source
 * @param resetsNamedScope - Whether an explicit reset replaces this named layout
 * @returns The edit to apply to the omitted source, if any
 */
export function planOmittedObjectSource(
  context: SourceInstall,
  child: FieldSource,
  wasTerminalMember: boolean,
  resetsNamedScope: boolean,
): 'clear' | 'restore' | undefined {
  if (
    (child.instance !== undefined &&
      context.baseline.fields.has(child.instance)) ||
    wasTerminalMember ||
    (resetsNamedScope && context.resetsScope && context.sources.has(child.slot))
  )
    return 'clear';
  if (context.wasSuppliedInStep?.(child, true)) return 'restore';
  return undefined;
}
