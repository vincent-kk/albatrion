import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate } from '../../../../../../structures/blueprint';
import type {
  AnalysisContext,
  SchemaInput,
} from '../../../../types/analysis';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { createBlueprintGate } from '../../gates/createBlueprintGate';
import { resolveReference } from '../../references/resolveReference';

/**
 * Follow a chain of `$ref`s from one declaration and add the active control of each schema it passes, so the holder
 * is conditional on everything it refers through. The chain stops where it closes on itself or on a schema that is
 * being expanded.
 * @param context - Construction state that resolves references.
 * @param input - The declaration that holds the first reference.
 * @param authored - The `$ref` the declaration authors.
 * @param visiting - Authored positions currently expanded within this slot.
 * @param gates - The declaration's gates; this call appends to them.
 * @returns The target of the first reference.
 * @throws When a reference of the chain cannot be resolved.
 */
export function collectReferenceGates(
  context: AnalysisContext,
  input: SchemaInput,
  authored: string,
  visiting: readonly string[],
  gates: BlueprintGate[],
): ReturnType<typeof resolveReference> | undefined {
  let referenceTarget: ReturnType<typeof resolveReference> | undefined;
  let references: Set<string> | undefined;
  let reference = authored;
  let location = input.schemaPath;
  while (true) {
    const target = resolveReference(context, reference, location);
    referenceTarget ??= target;
    if (
      target.schemaPath === input.schemaPath ||
      visiting.includes(target.schemaPath) ||
      references?.has(target.schemaPath)
    )
      break;
    const targetSchema = readSchemaObject(target.schema);
    if (targetSchema.controls?.active !== undefined)
      gates.push(
        createBlueprintGate({
          kind: CONTROL_KEY.active,
          schemaPath: appendSegment(
            appendSegment(target.schemaPath, SCHEMA_GROUP.controls),
            CONTROL_KEY.active,
          ),
          condition: targetSchema.controls.active,
          ...(input.isFragment && { isFragmentActive: true }),
        }),
      );
    if (typeof targetSchema.$ref !== 'string') break;
    (references ??= new Set()).add(target.schemaPath);
    reference = targetSchema.$ref;
    location = target.schemaPath;
  }
  return referenceTarget;
}
