import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { CompiledForm } from '../../../structures/graph/types/compiledForm';
import type { FormInput } from '../../../structures/contract/types/formInput';
import {
  REFUSAL_CONTROLS_INJECT_TO,
  REFUSAL_NULLABLE_ARRAY,
  REFUSAL_NULLABLE_OBJECT,
  REFUSAL_OPTIONS_OMIT_EMPTY,
  REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY,
  REFUSAL_OPTIONS_TERMINAL,
  REFUSAL_RECURSIVE_REFERENCE,
  REFUSAL_VIRTUAL_GROUP,
} from '../constants/compileRefusal';
import { compileRoot } from './compileFormInput/utils/compileRoot';
import { readFormAdmissionFeatures } from './compileFormInput/utils/readFormAdmissionFeatures';
import { readPositionGateRefusal } from './compileFormInput/utils/readPositionGateRefusal';

/** Ordinary refusals that may admit a root with a fixed injection layout. */
const INJECTION_FEATURES = new Set([
  REFUSAL_CONTROLS_INJECT_TO,
  REFUSAL_NULLABLE_OBJECT,
  REFUSAL_NULLABLE_ARRAY,
  SCHEMA_TYPE_ARRAY,
  NODE_TYPE_UNION,
  REFUSAL_VIRTUAL_GROUP,
  REFUSAL_OPTIONS_OMIT_EMPTY,
  REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY,
]);

/**
 * Compile a form under the rules its authored declarations require.
 * @param input - The form's static graph input.
 * @returns The compiled form, or the first applicable refusal name.
 */
export function compileFormInput(input: FormInput): CompiledForm | string {
  const ordinary = compileRoot(input, false);
  if (typeof ordinary !== 'string') return ordinary;

  const features = readFormAdmissionFeatures(input.root);
  if (features.hasGate && features.hasInjection) return REFUSAL_CONTROLS_INJECT_TO;
  if (features.hasGate && features.hasRecursiveReference) return REFUSAL_RECURSIVE_REFERENCE;
  if (features.hasGate) {
    const gated = compileRoot(input, true);
    if (typeof gated === 'string') return gated.startsWith('position-') || gated === REFUSAL_OPTIONS_TERMINAL || gated === REFUSAL_CONTROLS_INJECT_TO ? gated : ordinary;
    return readPositionGateRefusal(gated.facts) ?? gated;
  }

  let candidate = ordinary;
  if (INJECTION_FEATURES.has(ordinary)) {
    const injections = compileRoot(input, false, true);
    if (typeof injections !== 'string') return injections;
    if (injections === REFUSAL_OPTIONS_TERMINAL || injections === REFUSAL_OPTIONS_OMIT_EMPTY || injections === REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY) return injections;
    candidate = injections;
  }
  if (candidate === REFUSAL_RECURSIVE_REFERENCE) {
    const references = compileRoot(input, false, true, features.recursiveProperties);
    if (typeof references !== 'string') return references;
  }
  return ordinary;
}
