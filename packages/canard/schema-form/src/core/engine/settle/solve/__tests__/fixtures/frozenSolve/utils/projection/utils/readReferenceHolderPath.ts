// Frozen from 5d8267fd8 for the independent Solve oracle.
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { parsePointerSegments } from '@/schema-form/helpers/jsonPointer';

import type {
  BlueprintChildEntry,
  BlueprintNode,
  BlueprintSchema,
} from '../../../../../../../../blueprint/index';
import { isPlainValueObject } from '../../../../../../../utils/readings/isPlainValueObject';

/**
 * Read the authored address of a holder that refers to another shape.
 * @param schema - Root authored schema, used when a reusable edge stores its resolved body.
 * @param template - Row used at this occurrence.
 * @param entry - Binding whose authored declarations can differ from its reusable row.
 * @returns Authored holder path, or absence for an ordinary structural declaration.
 */
export function readReferenceHolderPath(
  schema: BlueprintSchema,
  template: BlueprintNode,
  entry?: BlueprintChildEntry,
): string | undefined {
  const declarations = entry?.declarations ?? template.declarations;
  const holder = declarations.find(
    ({ schema }) =>
      isPlainValueObject(schema) && typeof schema.$ref === 'string',
  );
  if (holder) return holder.schemaPath;
  const first = declarations[0];
  if (!entry || !first || first.schemaPath === entry.node.schemaPath) return;
  let authored: unknown = schema;
  for (const name of parsePointerSegments(first.schemaPath)) {
    if (
      typeof name !== 'string' ||
      authored === null ||
      typeof authored !== 'object' ||
      !hasOwnProperty(authored, name)
    )
      return undefined;
    authored = Reflect.get(authored, name);
  }
  if (isPlainValueObject(authored) && typeof authored.$ref === 'string')
    return first.schemaPath;
  return undefined;
}
