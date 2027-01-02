import { describeGate } from '../../../../../structures/blueprint';
import type {
  AnalysisContext,
  SchemaInput,
  TemplateIdentity,
} from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { describeInputOrder } from './getTemplateKey/describeInputOrder';
import { resolveReference } from './resolveReference';

/** Marks the address of what a reference with nothing beside it leads to. No authored address begins so. */
const REFERENCE_PREFIX = '$ref ';

/**
 * Identify a template by everything a decision inside it reads: its authored inputs, relative gates and admission scopes,
 * and how the inputs stand to each other. Two uses with one key come out the same.
 * @param context - Root reference resolver.
 * @param inputs - Ordered schema contributions, including all gate occurrences.
 * @returns The sharing key, with what tells how the children are laid out (`describeArrangement`), which a leaf has no use for.
 */
export function getTemplateKey(
  context: AnalysisContext,
  inputs: readonly SchemaInput[],
): TemplateIdentity {
  const locations = inputs.map((input) => {
    const schema = readSchemaObject(input.schema);
    // The declarations of a template begin with the reference, so the place its target is written at is another one.
    const location =
      typeof schema.$ref === 'string' && Object.keys(schema).length === 1
        ? REFERENCE_PREFIX +
          resolveReference(context, schema.$ref, input.schemaPath).schemaPath
        : input.schemaPath;
    return input.isAdmissionOnly
      ? [location, input.context, true, input.isUnstatedTag === true]
      : [location, input.context];
  });
  const authored = JSON.stringify(
    inputs.map(({ gates, isDeclaredInFragment, isMovable }, index) => {
      const described = gates.map(describeGate);
      return isDeclaredInFragment || isMovable
        ? [
            locations[index],
            described,
            isDeclaredInFragment === true,
            isMovable === true,
          ]
        : [locations[index], described];
    }),
  );
  const order = inputs.length > 1 ? describeInputOrder(inputs) : undefined;
  return {
    key: order ? authored + JSON.stringify(order) : authored,
    locations,
    order,
  };
}
