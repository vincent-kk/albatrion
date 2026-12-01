import { dispatchApplyFormErrors } from '../../../engine';
import type { ValidationIssue } from '../../../engine';
import { requireRuntimeFieldNode } from '../../runtime/requireRuntimeFieldNode';
import type { FieldNode } from '../../type';

/**
 * Route a Form-prop error list through the engine binding.
 * @param root - Live root received by the provider.
 * @param errors - Current errors prop, normalized to a list.
 * @param previous - Previous errors prop, normalized to a list.
 * @param origin - Load phase or committed prop update.
 */
export const applyFieldNodeFormErrors = (
  root: FieldNode,
  errors: readonly ValidationIssue[],
  previous: readonly ValidationIssue[],
  origin: 'load' | 'write',
): void =>
  dispatchApplyFormErrors(
    requireRuntimeFieldNode(root, true),
    errors,
    previous,
    origin,
  );
