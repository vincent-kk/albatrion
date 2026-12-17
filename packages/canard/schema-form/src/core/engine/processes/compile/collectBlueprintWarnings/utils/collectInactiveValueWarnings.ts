import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Fn } from '@aileron/declare';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';

import { FormWarningCode } from '../../../../../../errors';
import { CONTROL_KEY } from '../../../../foundations/constants/controlKey';
import type { ValidatedControls } from '../../../../foundations/utils/controls/readValidatedControls';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';

/**
 * Collect incompatible exit controls only for the requested diagnostic consumer.
 * @param controls - Authored controls at one declaration or fields layer
 * @param schemaPath - Authored schema position owning this controls object
 * @param emit - Owner's location-deduplicating diagnostic sink
 * @returns Nothing; literal clear conflicts are warnings rather than schema errors
 */
export const collectInactiveValueWarnings = (
  controls: ValidatedControls | undefined,
  schemaPath: string,
  emit: Fn<[diagnostic: BlueprintDiagnostic]>,
): void => {
  if (!controls) return;
  if (
    hasOwnProperty(controls, CONTROL_KEY.inactiveValue) &&
    Reflect.get(controls, CONTROL_KEY.unsetOnInactive) === true
  )
    emit({
      code: FormWarningCode.InactiveValueWithUnsetOnInactive,
      level: FORM_ERROR_LEVEL_WARNING,
      schemaPath: appendSegment(schemaPath, SCHEMA_GROUP.controls),
      details: {},
    });
  const fields = controls.fields;
  if (!fields) return;
  for (let index = 0; index < fields.length; index++) {
    const field = fields[index];
    if (!field) continue;
    collectInactiveValueWarnings(
      field.controls,
      appendSegment(
        appendSegment(appendSegment(schemaPath, SCHEMA_GROUP.controls), CONTROL_KEY.fields),
        index,
      ),
      emit,
    );
  }
};
