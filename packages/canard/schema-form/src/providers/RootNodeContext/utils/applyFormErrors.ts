import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { applyFieldNodeFormErrors } from '@/schema-form/core';
import type { FieldNode, ValidationIssue } from '@/schema-form/core';
import { FORM_ERROR_ORIGIN_WRITE } from '@/schema-form/constants/formError';

/**
 * Normalize and apply the externally supplied errors prop at a provider commit.
 * @param root - Current mounted form root.
 * @param errors - New Form-prop list.
 * @param previous - Previous Form-prop list from this binding.
 * @param origin - Whether the provider is loading or updating the root.
 */
export const applyFormErrors = (
  root: FieldNode,
  errors: readonly ValidationIssue[] = EMPTY_ARRAY,
  previous: readonly ValidationIssue[] = EMPTY_ARRAY,
  origin: 'load' | 'write' = FORM_ERROR_ORIGIN_WRITE,
): void =>
  applyFieldNodeFormErrors(
    root,
    isArray(errors) ? errors : EMPTY_ARRAY,
    isArray(previous) ? previous : EMPTY_ARRAY,
    origin,
  );
