import type { Fn } from '@aileron/declare';

import { appendSegment, rebasePointer } from '@/schema-form/helpers/jsonPointer';
import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_SCOPE_FRAGMENT,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type {
  AnalysisContext,
  MutableNode,
  SchemaInput,
} from '../../../../types/analysis';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { appendChildEntries } from '../appendChildEntries';
import { assertAddressableName } from '../assertAddressableName';
import { populateVirtualNodes } from '../populateVirtualNodes';
import { inheritReferencePriority } from '../utils/inheritReferencePriority';
import { nameChildren } from './nameChildren';

/**
 * Bind the properties of an object described by one ungated declaration, whose inputs need no merging.
 * @param context - Root-local graph and declaration state
 * @param node - Registered template to fill
 * @param build - Owner's recursive template constructor
 * @returns Whether the node was such an object and is complete; otherwise it is untouched
 */
export const populateSoleDeclaration = (
  context: AnalysisContext,
  node: MutableNode,
  build: Fn<
    [context: AnalysisContext, inputs: readonly SchemaInput[], path: string],
    MutableNode[]
  >,
): boolean => {
  if (node.kind === SCHEMA_TYPE_OBJECT && node.declarations.length === 1) {
    const declaration = node.declarations[0];
    const priority = declaration[REFERENCE_SETTING_PRIORITY];
    const schema = readSchemaObject(declaration.schema);
    if (
      declaration.context === DECLARATION_CONTEXT_CONJUNCTION &&
      declaration.gates.length === 0 &&
      !schema.controls?.fields?.length &&
      schema.properties &&
      typeof schema.properties === 'object'
    ) {
      const base: Pick<SchemaInput, 'context' | 'gates' | 'fragment' | 'role'> = {
        context: declaration.context,
        gates: declaration.gates,
        fragment: context.fragments[declaration.fragmentId],
        role: DECLARATION_ROLE_DECLARATION,
      };
      context.metChildren.add(nameChildren(declaration, SCHEMA_TYPE_OBJECT));
      const propertiesPath = appendSegment(
        declaration.schemaPath,
        SCHEMA_KEYWORD_PROPERTIES,
      );
      const properties = Object.entries(schema.properties);
      for (let index = 0; index < properties.length; index++) {
        const [name, child] = properties[index];
        assertAddressableName(context, declaration.schemaPath, name);
        const path = appendSegment(node.path, name);
        const input: SchemaInput = {
          context: base.context,
          gates: base.gates,
          fragment: base.fragment,
          role: base.role,
          ...(declaration.scope === DECLARATION_SCOPE_FRAGMENT && {
            isDeclaredInFragment: true,
          }),
          ...(declaration.isMovable && { isMovable: true }),
          schema: child,
          schemaPath: rebasePointer(path, node.path, propertiesPath),
          order: [...declaration.order, 0, index],
          ...priority && inheritReferencePriority(priority),
        };
        const inputs = [input];
        appendChildEntries(
          context,
          node,
          name,
          path,
          inputs,
          build(context, inputs, path),
        );
      }
      populateVirtualNodes(context, node);
      return true;
    }
  }
  return false;
};
