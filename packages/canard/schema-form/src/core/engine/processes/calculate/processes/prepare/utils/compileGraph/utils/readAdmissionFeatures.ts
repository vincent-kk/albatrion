import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { Admission } from '../../../types/compileUnit';
import { walkBindings } from './readAdmissionFeatures/walkBindings';

/**
 * Read what the declarations of a form ask of the compiler, before it compiles them.
 * @param root - The authored root binding.
 * @returns The whole-form facts and authored property bindings that recur.
 */
export function readAdmissionFeatures(root: EdgeInput): Admission {
  // Without a reference only the same edge can come back, so its identity is enough and no key is built.
  return walkBindings(root, false) ?? walkBindings(root, true)!;
}
