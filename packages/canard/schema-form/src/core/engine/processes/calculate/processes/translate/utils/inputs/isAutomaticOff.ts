import type { FieldNodeRecord } from '../../../../../../structures/record';
import { WriteOption } from '../../../../../../foundations/types/value';

/**
 * Tell whether a call holds automatic writes off (isAutomaticDisabled.ts:9-16): its own override, disable before
 * enable, else the form default.
 * @param option - The call's write option bits.
 * @param root - The root record; its runtime holds the form default.
 */
export function isAutomaticOff<Self extends FieldNodeRecord<Self>>(option: unknown, root: Self): boolean {
  const bits = Number(option);
  if (bits & WriteOption.DisableAutomaticWrites) return true;
  if (bits & WriteOption.EnableAutomaticWrites) return false;
  return root.runtime.disableAutomaticWrites === true;
}
