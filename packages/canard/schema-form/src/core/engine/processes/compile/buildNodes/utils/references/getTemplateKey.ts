import type {
  AnalysisContext,
  SchemaInput,
  TemplateIdentity,
} from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { describeGate } from '../gates/describeGate';
import { describeInputOrder } from './getTemplateKey/describeInputOrder';
import { resolveReference } from './resolveReference';

/**
 * Identify a template by everything a decision inside it reads: its authored inputs, relative gates and admission scopes,
 * and how the inputs stand to each other. Two uses with one key come out the same.
 * @param context - Root reference resolver.
 * @param inputs - Ordered schema contributions, including all gate occurrences.
 * @returns The sharing key, and the shape and variant used only to defer recursive edges.
 */
export function getTemplateKey(
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
): TemplateIdentity {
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
  const authored = JSON.stringify(
    inputs.map(({ gates, isDeclaredInFragment }, index) => {
      const described = gates.map(describeGate);
      return isDeclaredInFragment
        ? [locations[index], described, true]
        : [locations[index], described];
    }),
  );
  const order = describeInputOrder(inputs);
  const shape = describeSet(locations);
  return {
    key: order ? authored + JSON.stringify(order) : authored,
    shape,
    variant: inputs.every(({ gates }) => !gates.length)
      ? shape
      : describeSet(
          locations.map((location, index) => [
            location,
            inputs[index].gates.length > 0,
          ]),
        ),
  };
}

/** Encode entries without their order and repetition. */
const describeSet = (entries: readonly unknown[]) =>
  JSON.stringify(
    [...new Set(entries.map((entry) => JSON.stringify(entry)))].sort(),
  );
