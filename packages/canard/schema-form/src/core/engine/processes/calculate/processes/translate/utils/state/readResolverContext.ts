import { cloneLite } from '@winglet/common-utils/object';

import { copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';
import type { InactiveValueContext } from '@/schema-form/core/engine/foundations/types/controls';

import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Isolate the model's eight callback context keys from the still-attached record tree.
 * @param node - Departing record at the preceding commit.
 * @param dataPath - Previous canonical pointer of the record.
 * @param context - Form context from the preceding commit.
 * @returns A fresh context for one resolver call.
 */
export function readResolverContext<Self extends FieldNodeRecord<Self>>(
  node: Self, dataPath: string, context: InactiveValueContext['context'],
): InactiveValueContext {
  const parent = node.__parent__;
  const root = node.rootNode;
  return {
    dataPath,
    schemaPath: node.blueprintNode.schemaPath,
    jsonSchema: cloneLite(node.__schema__.schema),
    parentValue: parent ? copyCallerInput(parent.__outputValue__) : null,
    parentJSONSchema: parent ? cloneLite(parent.__schema__.schema) : null,
    rootValue: copyCallerInput(root.__outputValue__),
    rootJSONSchema: cloneLite(root.__schema__.schema),
    context: cloneLite(context),
  };
}
