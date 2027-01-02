import { listGates } from '../../../../structures/blueprint';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';

import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';


import { FormWarningCode } from '../../../../../../errors';
import type { PendingFormErrorRecord } from '../../../../../../errors';
import { queueWarningRecord } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';

/**
 * Queue the once-per-load warning that the schema's `if` conditions select no branch without a validator.
 * @param root - Mounted form root whose blueprint and warning keys are read
 * @returns Nothing; the record joins the mount chain's occurrences and pending warnings
 */
export const queueConditionalSchemaWarning = <
  Self extends FieldNodeRecord<Self>,
>(
  root: Self,
): void => {
  const runtime = root.runtime;
  const code = FormWarningCode.ConditionalSchemaWithoutValidator;
  if (
    runtime.validator ||
    !runtime.errorReporter?.hasConsumer() ||
    runtime.warningKeys?.has(code)
  )
    return;
  const gate = runtime.blueprint.fragments
    .flatMap(({ gates }) => listGates(gates))
    .find(({ kind }) => kind === GATE_KIND_IF);
  if (!gate) return;
  (runtime.warningKeys ??= new Set()).add(code);
  const record: PendingFormErrorRecord = {
    level: FORM_ERROR_LEVEL_WARNING,
    code,
    message: 'Conditional schema is inactive without a validator',
    schemaPath: gate.schemaPath,
  };
  queueWarningRecord(runtime, code, record);
};
