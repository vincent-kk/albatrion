import type { CompiledGraph } from '../../../structures/graph/types/compiledGraph';
import type { GraphInput } from '../../../structures/contract/types/graphInput';
import { compileRoot } from './compileGraph/utils/compileRoot';
import { readAdmissionFeatures } from './compileGraph/utils/readAdmissionFeatures';

/**
 * Compile a graph under the rules its authored declarations require.
 * @param input - The static graph input of one blueprint.
 * @returns The compiled graph, or the first applicable refusal name.
 */
export function compileGraph(input: GraphInput): CompiledGraph | string {
  return compileRoot(input, readAdmissionFeatures(input.root));
}
