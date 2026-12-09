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
 */
export function applyAction(root: FieldNode, action: Action): void {
  const option =
    'automatic' in action
      ? action.automatic === 'off'
        ? SetValueOption.DisableAutomaticWrites
        : action.automatic === 'on'
          ? SetValueOption.EnableAutomaticWrites
          : undefined
      : undefined;
  if ('kind' in action) {
    if (action.kind === 'load' || action.kind === 'form-reset') {
      reloadFieldNodeForm(root, action.value, option);
      return;
    }
    if (action.kind === 'context') {
      setContext(root, action.value);
      return;
    }
    if (action.kind === 'setHeld' || action.kind === 'resetHeld')
      throw new Error('Expected a path-addressed probe action');
  }
  const path = action.path;
  const node = path === '' ? root : root.find(path);
  if (!node || !node.isActive) {
    if ('kind' in action && action.kind === 'reset') return;
    throw new Error('No live field at ' + path);
  }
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
      node.resetSubtree();
      return;
    case 'input':
      writeFieldNodeInput(node, action.value, option);
      return;
    case 'update':
      node.setValue(action.update, option);
      return;
    case 'clear':
    case 'pop':
    case 'updateItem':
    case 'insert':
    case 'push':
    case 'remove':
      if (!isArrayNode(node)) throw new Error('Expected array at ' + path);
      if (action.kind === 'clear') node.clear();
      else if (action.kind === 'pop') node.pop();
      else if (action.kind === 'updateItem')
        node.update(action.index, action.value);
      else if (action.kind === 'push') node.push(action.value);
      else if (action.kind === 'insert')
        node.insert(action.index, action.value);
      else node.remove(action.index);
  }
}
