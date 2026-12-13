import type { CompiledForm } from '../../types/compiledForm';
import type { FormInput } from '../../../types/engineContract/formInput';
import { compileRoot } from './compileFormInput/utils/compileRoot';
import { readFormAdmissionFeatures } from './compileFormInput/utils/readFormAdmissionFeatures';
import { readPositionGateRefusal } from './compileFormInput/utils/readPositionGateRefusal';

/** Ordinary refusals that may admit a root with a fixed injection layout. */
const INJECTION_FEATURES = new Set(['controls.injectTo', 'nullableObject', 'nullableArray', 'array', 'union', 'virtualGroup', 'options.omitEmpty', 'options.omitTrailingEmpty']);

/**
 * Compile a form under the rules its authored declarations require.
 * @param input - The form's static graph input.
 * @returns The compiled form, or the first applicable refusal name.
 */
export function compileFormInput(input: FormInput): CompiledForm | string {
  const ordinary = compileRoot(input, false);
  if (typeof ordinary !== 'string') return ordinary;

  const features = readFormAdmissionFeatures(input.root);
  if (features.hasGate && features.hasInjection) return 'controls.injectTo';
  if (features.hasGate && features.hasRecursiveReference) return 'ref';
  if (features.hasGate) {
    const gated = compileRoot(input, true);
    if (typeof gated === 'string') return gated.startsWith('position-') || gated === 'options.terminal' || gated === 'controls.injectTo' ? gated : ordinary;
    return readPositionGateRefusal(gated.facts) ?? gated;
  }

  let candidate = ordinary;
  if (INJECTION_FEATURES.has(ordinary)) {
    const injections = compileRoot(input, false, true);
    if (typeof injections !== 'string') return injections;
    if (injections === 'options.terminal' || injections === 'options.omitEmpty' || injections === 'options.omitTrailingEmpty') return injections;
    candidate = injections;
  }
  if (candidate === 'ref') {
    const references = compileRoot(input, false, true, features.recursiveProperties);
    if (typeof references !== 'string') return references;
  }
  return ordinary;
}
