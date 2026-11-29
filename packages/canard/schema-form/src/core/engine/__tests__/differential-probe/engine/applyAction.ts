import {
  type FieldNode,
  SetValueOption,
  isArrayNode,
  reloadFieldNodeForm,
  setContext,
  writeFieldNodeInput,
} from '@/schema-form/core/surface';

import type { Action } from '../types';

/**
 * Submit one action through a public node or the Form binding.
 * @param root - Mounted engine root.
 * @param action - Action from the probe workload.
 * @param snapshot - Latest whole-form load input for form reset.
 */
export function applyAction(
  root: FieldNode,
  action: Action,
  snapshot: unknown,
): void {
  const option =
    'automatic' in action
      ? action.automatic === 'off'
        ? SetValueOption.DisableAutomaticWrites
        : action.automatic === 'on'
          ? SetValueOption.EnableAutomaticWrites
          : undefined
      : undefined;
  if ('kind' in action) {
    if (action.kind === 'load') {
      reloadFieldNodeForm(root, action.value, option);
      return;
    }
    if (action.kind === 'context') {
      setContext(root, action.value);
      return;
    }
    if (action.kind === 'setHeld')
      throw new Error('Expected a path-addressed probe action');
  }
  const path = action.path;
  const node = path === '' ? root : root.find(path);
  if (!node) return;
  if (!('kind' in action)) {
    node.setValue(
      action.value,
      (option ?? 0) |
        (action.merge ? SetValueOption.Merge : SetValueOption.Overwrite),
    );
    return;
  }
  switch (action.kind) {
    case 'reset':
      if (path === '') reloadFieldNodeForm(root, snapshot, option);
      else node.resetSubtree();
      return;
    case 'input':
      writeFieldNodeInput(node, action.value, option);
      return;
    case 'update':
      node.setValue(action.update, option);
      return;
    case 'clear':
    case 'insert':
    case 'push':
    case 'remove':
      if (!isArrayNode(node)) throw new Error('Expected array at ' + path);
      if (action.kind === 'clear') node.clear();
      else if (action.kind === 'push') node.push(action.value);
      else if (action.kind === 'insert')
        node.insert(action.index, action.value);
      else node.remove(action.index);
  }
}
