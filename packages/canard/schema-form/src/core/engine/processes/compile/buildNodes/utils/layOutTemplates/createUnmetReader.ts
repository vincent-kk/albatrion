import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../types/analysis';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { nameChildren } from '../children/populateNodeChildren/nameChildren';

/**
 * Create what tells whether the templates built so far leave something unmet that a declaration in them writes: children that no
 * layout gave, or controls that stand only where a leaf leaves them to the validator. While nothing is left, every template that a
 * reader finds later is made of declarations that are known, whatever kinds it has.
 * @param context - Construction state; its templates and what the layouts have met are read anew at each call.
 */
export function createUnmetReader({
  nodes,
  metChildren,
}: Pick<AnalysisContext, 'nodes' | 'metChildren'>): () => boolean {
  const controlled = new Set<string>();
  const waiting = new Set<string>();
  let read = 0;
  const isMet = (name: string) => metChildren.has(name) || controlled.has(name);
  return () => {
    for (; read < nodes.length; read++)
      for (const declaration of nodes[read].declarations) {
        if (!declaration.isValidationOnly) controlled.add(declaration.schemaPath);
        for (const name of listWritten(declaration))
          if (!isMet(name)) waiting.add(name);
      }
    for (const name of waiting) if (isMet(name)) waiting.delete(name);
    return waiting.size > 0;
  };
}

/** Name what a declaration writes that some template has to take: its controls and its children. */
function listWritten(declaration: PropertyDeclaration): readonly string[] {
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

const isObject = (value: unknown): boolean =>
  typeof value === 'object' && value !== null;
