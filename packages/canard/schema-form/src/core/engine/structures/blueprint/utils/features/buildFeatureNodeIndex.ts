import {
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { CONTROL_KEY } from '../../../../foundations/constants/controlKey';
import { readValidatedControls } from '../../../../foundations/utils/controls/readValidatedControls';
import type { Blueprint } from '../../types/blueprint';
import type { PropertyDeclaration } from '../../types/node';

/**
 * Index possible watch targets without selecting gates or reading values.
 * @param blueprint - Completed finite graph, including recursive and array templates
 * @param start - First template absent from the index
 * @param index - Mutable watch membership from the earlier templates, when any
 * @returns Static watch membership keyed by template identity
 */
export const buildFeatureNodeIndex = (
  blueprint: Blueprint,
  start = 0,
  index = { watchNodes: new Set<number>() },
) => {
  const { watchNodes } = index;
  for (let position = start; position < blueprint.nodes.length; position++) {
    const node = blueprint.nodes[position];
    if (declaresWatch(node.declarations)) watchNodes.add(node.id);
    for (const child of node.childEntries)
      if (declaresWatch(child.declarations)) watchNodes.add(child.node.id);
    for (const child of node.itemCandidates ?? (node.item ? [node.item] : []))
      if (declaresWatch(child.declarations)) watchNodes.add(child.id);
    for (const [index, item] of (node.prefixItems ?? []).entries())
      for (const child of node.prefixItemCandidates?.[index] ?? [item])
        if (declaresWatch(child.declarations)) watchNodes.add(child.id);
  }
  return index;
};

function declaresWatch(declarations: readonly PropertyDeclaration[]): boolean {
  return declarations.some(({ isValidationOnly, scope, schema }) => {
    if (isValidationOnly || scope !== DECLARATION_SCOPE_NODE || typeof schema !== 'object')
      return false;
    const controls = readValidatedControls(schema);
    return controls !== undefined && Reflect.get(controls, CONTROL_KEY.watch) !== undefined;
  });
}
