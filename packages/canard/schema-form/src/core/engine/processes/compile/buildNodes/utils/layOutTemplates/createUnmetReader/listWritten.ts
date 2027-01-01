import { SCHEMA_TYPE_ARRAY, SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { nameChildren } from '../../children/populateNodeChildren/nameChildren';

/** Name what a declaration writes that some template has to take: its controls and its children. */
export function listWritten(declaration: PropertyDeclaration): readonly string[] {
  const { controls, properties, prefixItems, items } = readSchemaObject(
    declaration.schema,
  );
  return [
    ...(controls ? [declaration.schemaPath] : []),
    ...(isObject(properties) ? [nameChildren(declaration, SCHEMA_TYPE_OBJECT)] : []),
    ...(isObject(prefixItems) || isObject(items)
      ? [nameChildren(declaration, SCHEMA_TYPE_ARRAY)]
      : []),
  ];
}

/** Tell whether a value can hold schemas. */
const isObject = (value: unknown): boolean =>
  typeof value === 'object' && value !== null;
