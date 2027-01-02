import { isArray } from '@winglet/common-utils/filter';

import {
  EDGE_KIND_ITEM,
  EDGE_KIND_PREFIX,
} from '@/schema-form/core/engine/foundations/constants/edgeKind';
import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { FormErrorCode } from '../../../../../../../../errors';
import { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type {
  AnalysisContext,
  SchemaInput,
} from '../../../../types/analysis';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { descendGateHosts } from '../../../../utils/children/descendGateHosts';
import { throwBlueprintError } from '../../../../utils/diagnostics/throwBlueprintError';
import { inheritReferencePriority } from './inheritReferencePriority';

/** Child inputs of an array owner, collected over its declarations. */
export interface ItemInputs {
  /** Inputs of the repeated item, rebased onto it. */
  readonly items: SchemaInput[];
  /** Inputs by tuple position, rebased onto the position; none for one that is written without a schema. */
  readonly tuples: Map<number, SchemaInput[]>;
  /** Repeated inputs relative to the owner, with the first position each covers. */
  readonly tails: { readonly firstIndex: number; readonly input: SchemaInput }[];
}

/**
 * Add what one declaration states about the owner's array positions.
 * @param context - Root-local graph and declaration state, for diagnostics.
 * @param declaration - The owner's declaration.
 * @param schema - The declaration's schema as an object.
 * @param base - What every child of the declaration inherits from it.
 * @param collected - The owner's inputs; this call appends to its lists.
 * @throws When `prefixItems` is not an array or `items` is neither a schema nor a list.
 */
export function collectItemInputs(
  context: AnalysisContext,
  declaration: PropertyDeclaration,
  schema: ReturnType<typeof readSchemaObject>,
  base: Pick<
    SchemaInput,
    'context' | 'gates' | 'fragment' | 'role' | 'layoutPlace' | 'isMovable'
  >,
  collected: ItemInputs,
): void {
  const { items: itemInputs, tuples, tails: tailInputs } = collected;
  const priority = declaration[REFERENCE_SETTING_PRIORITY];
  const tuple =
    schema.prefixItems ?? (isArray(schema.items) ? schema.items : undefined);
  if (schema.prefixItems !== undefined && !isArray(schema.prefixItems))
    throwBlueprintError(
      FormErrorCode.UnexpectedArraySchema,
      declaration.schemaPath,
      { prefixItems: schema.prefixItems },
      context.options,
    );

  if (tuple) {
    for (let index = 0, count = tuple.length; index < count; index++) {
      const child: SchemaInput['schema'] | undefined = tuple[index];
      if (child === undefined) {
        // The place stays one of the tuple, and only other declarations can offer a field there.
        if (!tuples.has(index)) tuples.set(index, []);
        continue;
      }

      const input: SchemaInput = {
        ...base,
        schema: child,
        schemaPath: appendSegment(
          appendSegment(
            declaration.schemaPath,
            schema.prefixItems ? SCHEMA_KEYWORD_PREFIX_ITEMS : SCHEMA_KEYWORD_ITEMS,
          ),
          index,
        ),
        order: [...declaration.order, 0, index],
        ...priority && inheritReferencePriority(priority),
      };
      input.gates = descendGateHosts(input.gates, EDGE_KIND_PREFIX);
      const existing = tuples.get(index);
      if (existing) existing.push(input);
      else tuples.set(index, [input]);
    }
  }
  if (
    schema.items !== undefined &&
    typeof schema.items !== 'boolean' &&
    !isArray(schema.items)
  ) {
    if (schema.items === null || typeof schema.items !== 'object')
      throwBlueprintError(
        FormErrorCode.UnexpectedArraySchema,
        declaration.schemaPath,
        { items: schema.items },
        context.options,
      );
    const input: SchemaInput = {
      ...base,
      schema: schema.items,
      schemaPath: appendSegment(declaration.schemaPath, SCHEMA_KEYWORD_ITEMS),
      order: [...declaration.order, 0, 0],
      ...priority && inheritReferencePriority(priority),
    };
    itemInputs.push({
      ...input,
      gates: descendGateHosts(input.gates, EDGE_KIND_ITEM),
    });
    tailInputs.push({ firstIndex: tuple?.length ?? 0, input });
  }
  const additionalItems =
    isArray(schema.items) && schema.prefixItems === undefined
      ? schema.additionalItems
      : undefined;
  if (
    additionalItems !== null &&
    typeof additionalItems === 'object' &&
    !isArray(additionalItems)
  ) {
    const input: SchemaInput = {
      ...base,
      schema: additionalItems,
      schemaPath: appendSegment(declaration.schemaPath, SCHEMA_KEYWORD_ADDITIONAL_ITEMS),
      order: [...declaration.order, 0, schema.items.length],
      ...priority && inheritReferencePriority(priority),
    };
    itemInputs.push({
      ...input,
      gates: descendGateHosts(input.gates, EDGE_KIND_ITEM),
    });
    tailInputs.push({ firstIndex: schema.items.length, input });
  }
}
