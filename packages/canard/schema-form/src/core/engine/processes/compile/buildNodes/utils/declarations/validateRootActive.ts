import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { FormErrorCode } from '../../../../../../../errors';
import { SCHEMA_GROUP } from '../../../../../foundations/constants/schemaGroup';
import type { AnalysisContext } from '../../../types/analysis';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';

/**
 * Keep the form root active through every reference in its declaration chain.
 * @param context - Diagnostic collector for this analysis
 * @param path - Data host shared by a declaration and its fragments
 * @param isFragment - Whether the condition selects only a fragment
 * @param active - Authored control value after shallow validation
 * @param activePath - Schema location of the control, including any reference target
 * @returns Nothing. A root condition raises INVALID_CONTROL_SHAPE at its declaration.
 */
export const validateRootActive = (
  context: AnalysisContext,
  path: string,
  isFragment: boolean | undefined,
  active: unknown,
  activePath: string,
): void => {
  if (path === $.Root && !isFragment && active !== true)
    throwBlueprintError(
      FormErrorCode.InvalidControlShape,
      activePath,
      {
        group: SCHEMA_GROUP.controls,
        key: CONTROL_KEY.active,
        expected: 'true',
        guidance:
          'The root must stay active because hiding it removes the inputs that could reactivate it. Remove controls.active or set it to the boolean true. To hide the form, render no <Form>, or put the fields in an object and set controls.active there.',
      },
      context.options,
    );
};
