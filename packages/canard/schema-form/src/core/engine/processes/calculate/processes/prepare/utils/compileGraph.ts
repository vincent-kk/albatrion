import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';
import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { CompiledGraph } from '../../../structures/graph/types/compiledGraph';
import type { GraphInput } from '../../../structures/contract/types/graphInput';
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
import { compileRoot } from './compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from './compileGraph/utils/readAdmissionFeatures';
import { readPositionGateRefusal } from './compileGraph/utils/readPositionGateRefusal';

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
 * Compile a graph under the rules its authored declarations require.
 * @param input - The static graph input of one blueprint.
 * @returns The compiled graph, or the first applicable refusal name.
 */
export function compileGraph(input: GraphInput): CompiledGraph | string {
  const ordinary = compileRoot(input, false);
  if (typeof ordinary !== 'string') return ordinary;

  const features = readAdmissionFeatures(input.root);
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
