import type { CompiledGraph } from '../../../structures/graph/types/compiledGraph';
import type { GraphInput } from '../../../structures/contract/types/graphInput';
import {
  REFUSAL_CONTROLS_INJECT,
  REFUSAL_RECURSIVE_REFERENCE,
} from '../constants/compileRefusal';
import { compileRoot } from './compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from './compileGraph/utils/readAdmissionFeatures';

/**
 * Compile a graph under the rules its authored declarations require.
 * @param input - The static graph input of one blueprint.
 * @returns The compiled graph, or the first applicable refusal name.
 */
export function compileGraph(input: GraphInput): CompiledGraph | string {
  const admission = readAdmissionFeatures(input.root);
  const { hasGate, hasInjection, recursiveProperties } = admission;
  if (hasGate && hasInjection) return REFUSAL_CONTROLS_INJECT;
  if (hasGate && recursiveProperties) return REFUSAL_RECURSIVE_REFERENCE;
  return compileRoot(input, admission);
}
