import type { BoundRanks } from '../../../../../foundations/utils/ranks/boundRanks';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../types/analysis';

/**
 * Say what the ranks of a template become at a place that binds it.
 * @param context - Construction state that keeps the ranks every template was built with.
 * @param templates - The templates the place got for its inputs.
 * @param inputs - The inputs of the place.
 * @returns Undefined where the template carries the ranks of the place already, as at the place it was built at.
 */
export function readBoundRanks(
  context: AnalysisContext,
  templates: readonly MutableNode[],
  inputs: readonly SchemaInput[],
): BoundRanks | undefined {
  const template = context.templateRanks.get(templates);
  if (
    !template ||
    inputs.every(({ order }, index) => order === template[index])
  )
    return undefined;
  return { template, place: inputs.map(({ order }) => order) };
}
