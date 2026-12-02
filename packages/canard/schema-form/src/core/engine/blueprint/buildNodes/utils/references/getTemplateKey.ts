import type { AnalysisContext, SchemaInput } from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { describeGate } from '../gates/describeGate';
import { resolveReference } from './resolveReference';

/**
 * Identify a template by all its authored inputs and their relative gates.
 * @param context - Root reference resolver.
 * @param inputs - Ordered schema contributions, including all gate occurrences.
 * @returns The sharing key and the shape signature used only to defer recursive edges.
 */
export function getTemplateKey(
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
): { key: string; shape: string } {
  const locations = inputs.map((input) => {
    const schema = readSchemaObject(input.schema);
    const location =
      typeof schema.$ref === 'string' && Object.keys(schema).length === 1
        ? resolveReference(context, schema.$ref, input.schemaPath).schemaPath
        : input.schemaPath;
    return input.isAdmissionOnly
      ? [location, input.context, true]
      : [location, input.context];
  });
  return {
    key: JSON.stringify(
      inputs.map(({ gates }, index) => [
        locations[index],
        gates.map(describeGate),
      ]),
    ),
    shape: JSON.stringify(
      [...new Set(locations.map((input) => JSON.stringify(input)))].sort(),
    ),
  };
}
