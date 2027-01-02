import { dispatchResetForm } from '../../../engine';
import { requireRuntimeFieldNode } from '../../runtime/requireRuntimeFieldNode';
import type { FieldNode } from '../../type';

/**
 * Binding-only; not exported from src/index.ts.
 * Delegate the binding operation through the core entry boundary.
 * @param root - Live public root
 * @param value - Required new load snapshot; it may explicitly be undefined
 * @param settings - Whether the binding owns the load-validation slot
 * @returns Nothing; the dispatcher completes the operation synchronously
 */
export const reloadFieldNodeForm = (
  root: FieldNode,
  value: unknown,
  settings?: { deferValidation?: boolean },
): void =>
  dispatchResetForm(requireRuntimeFieldNode(root, true), value, settings);
