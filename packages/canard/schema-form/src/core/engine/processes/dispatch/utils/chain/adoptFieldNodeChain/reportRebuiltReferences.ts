import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { FormWarningCode } from '../../../../../../../errors';
import { queueWarningRecord } from '../../../../../structures/record';
import type { FieldNodeRuntime } from '../../../../../structures/record';
import { dedupeWarningRecord } from '../../report/dedupeWarningRecord';
import { readReferenceOnlySchemaPaths } from '../../report/readReferenceOnlySchemaPaths';

/**
 * Warn once per load that the form was rebuilt only because equal schema objects changed their identity.
 * @param previous - Runtime of the retired tree, read for its schema
 * @param next - Runtime that delivers the warning; nothing is compared without a consumer for it
 */
export const reportRebuiltReferences = <Self>(
  previous: FieldNodeRuntime<Self>,
  next: FieldNodeRuntime<Self>,
): void => {
  if (next.errorReporter?.hasConsumer()) {
    const paths =
      next.rebuiltReferenceSchemaPaths ??
      readReferenceOnlySchemaPaths(
        previous.blueprint?.schema,
        next.blueprint?.schema,
      );
    if (paths.length) {
      const code = FormWarningCode.ResetRebuiltByReference;
      const record = dedupeWarningRecord(
        (next.warningKeys ??= new Set()),
        code,
        $.Root,
        $.Root,
        () => 'Form reset rebuilt the schema by reference',
        { details: { schemaPaths: paths } },
      );
      if (record)
        queueWarningRecord(next, JSON.stringify([code, $.Root]), record);
    }
  }
};
