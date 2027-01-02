
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  NODE_STRATEGY_BRANCH,
} from '@/schema-form/constants/fieldNodeStrategies';
import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  NODE_PROPERTY_STRATEGY_CAPABILITY,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/nodeProperties';

import type { AnalysisContext, MutableNode } from '../../../../types/analysis';
import type {
  BlueprintChildEntry,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { createChildEntry } from '../../../../../../structures/blueprint';
import { copyBlueprintDeclarations } from '../../declarations/copyBlueprintDeclarations';
import { validateIntrinsicTerminalOptions } from '../../nodeTypes/validateIntrinsicTerminalOptions';

/**
 * Register the node of one virtual group and add it to its host after the real children.
 * @param context - Construction state receiving the node
 * @param host - Object that declares the group
 * @param name - Name of the group
 * @param fields - Member names; the node's children are the host's own edges to them, in this order
 * @param declarations - Every declaration of the group, frozen in development
 */
export const appendVirtualNode = (
  context: AnalysisContext,
  host: MutableNode,
  name: string,
  fields: readonly string[],
  declarations: readonly PropertyDeclaration[],
): void => {
  const childEntries: BlueprintChildEntry[] = [];
  for (let field = 0; field < fields.length; field++) {
    for (let index = 0; index < host.childEntries.length; index++) {
      const edge = host.childEntries[index];
      if (edge.name !== fields[field]) continue;
      const copy = {
        ...edge,
        declarations: copyBlueprintDeclarations(edge.declarations),
      };
      childEntries.push(
        process.env.NODE_ENV !== 'production' ? Object.freeze(copy) : copy,
      );
    }
  }
  validateIntrinsicTerminalOptions(context, NODE_TYPE_VIRTUAL, declarations);
  const node: MutableNode = {
    id: context.nodes.length,
    path: appendSegment(host.path, name),
    schemaPath: declarations[0].schemaPath,
    kind: NODE_TYPE_VIRTUAL,
    schemaType: undefined,
    isNullable: false,
    strategyCapability: { kind: NODE_STRATEGY_BRANCH },
    declarations:
      process.env.NODE_ENV !== 'production'
        ? Object.freeze(declarations)
        : declarations,
    childEntries,
    fields,
  };
  Object.defineProperty(node, NODE_PROPERTY_STRATEGY_CAPABILITY, {
    enumerable: false,
  });
  context.nodes.push(node);
  context.built?.push([node]);
  host.childEntries.push(
    createChildEntry(node, name, node.path, node.schemaPath),
  );
};
