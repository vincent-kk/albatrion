import {
  type FieldNode,
  mountFieldNode,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';
import { FieldNodeState } from '@/schema-form/core/engine/types/state';

/** Binding, interaction and node-listener operations in the synchronous replay. */
export type ExtendedReplayOperation =
  | { readonly kind: 'mount' }
  | { readonly kind: 'load'; readonly value: unknown }
  | { readonly kind: 'interaction'; readonly path: string; readonly touched: boolean }
  | { readonly kind: 'onInactive'; readonly path: string; readonly value: unknown };

/**
 * Apply a synchronous binding operation or a public interaction/listener operation.
 * @param root - The form built by the replay
 * @param operation - The next authored operation and its arguments
 * @param observeHandler - Records the handler arguments in a taint run
 * @returns Nothing; any effects finish synchronously
 */
export function runExtendedReplayOperation(
  root: FieldNode,
  operation: ExtendedReplayOperation,
  observeHandler?: (args: unknown[]) => void,
): void {
  switch (operation.kind) {
    case 'mount':
      mountFieldNode(root, undefined, undefined, { deferValidation: false });
      return;
    case 'load':
      reloadFieldNodeForm(root, operation.value, undefined, { deferValidation: false });
      return;
    case 'interaction':
    case 'onInactive': {
      const target = operation.path === '' ? root : root.find(operation.path);
      if (!target) throw new Error(`Missing replay target ${operation.path}`);
      if (operation.kind === 'interaction')
        target.setState({ [FieldNodeState.Touched]: operation.touched });
      else target.onInactive((...args) => {
        observeHandler?.(args);
        return operation.value;
      });
    }
  }
}
