import { readEffectiveSchema } from '../../../schema/readEffectiveSchema';
import { FormWarningCode } from '@/schema-form/errors';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';
import {
  MISFIT_ORIGIN_WRITE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';
import { indexFieldNodeWarning } from '../../../../../../../../structures/record';
import type { FieldNodeRecord, MisfitRecord } from '../../../../../../../../structures/record';
import type { Calculator } from '../../../../../../structures/contract/types/calculator';
import type { MisfitNotice } from '../../../../../../structures/contract/types/operationOutcome';
import type { FieldNodeWriteKind } from '../../../../../../../../foundations/types/value';
import type { RecordBinding } from '../../../../../../structures/binding/types/recordBinding';
import { receivedType } from '../../../warnings/receivedType';

/**
 * Turn one misfit notice into its MISFIT warning (`SettledOutcome.misfitNotices`, M:128, 144), its origin `write` named by the
 * call's kind; with an error-reporter consumer, the warning is also indexed and joins the chain's occurrences.
 * @param notice - The notice.
 * @param binding - The root's binding.
 * @param engine - The engine; its readings at the outcome's boundary.
 * @param kind - The call's write kind, the origin of a `write` notice.
 * @param runtime - The root's runtime; its commit number names the warning.
 * @returns The warning; undefined when the lifetime has no record, no reading or no JSON type.
 */
export function createMisfitWarning<Self extends FieldNodeRecord<Self>>(notice: MisfitNotice, binding: RecordBinding<Self>, engine: Calculator, kind: FieldNodeWriteKind,
  runtime: Self['runtime']): MisfitRecord | undefined {
  const node = binding.records.get(notice.ref);
  const reading = engine.read(notice.ref);
  if (!node || !reading || node.schemaType === undefined) return undefined;
  const declared = readEffectiveSchema(reading).schema;
  const effective = typeof declared === 'object' && declared.type === reading.kinds[0] ? reading.kinds[0] : reading.kinds;
  const warning: MisfitRecord = { level: FORM_ERROR_LEVEL_WARNING, code: FormWarningCode.Misfit, path: node.path,
    expected: { schemaType: node.schemaType, isNullable: node.isNullable, effective }, received: receivedType(node.source),
    reason: 'unconvertible', source: notice.origin === MISFIT_ORIGIN_WRITE ? kind : notice.origin };
  if (runtime.errorReporter?.hasConsumer()) {
    const commit = runtime.commitNumber ?? 0;
    const record = { level: FORM_ERROR_LEVEL_WARNING, code: FormWarningCode.Misfit, path: node.path, message: `Value does not fit the schema type at ${node.path} (commit ${commit})`,
      details: { path: node.path, expected: warning.expected, received: warning.received, reason: warning.reason, source: warning.source } } as const;
    indexFieldNodeWarning(runtime, JSON.stringify([FormWarningCode.Misfit, node.path, commit]), node.path, record);
    runtime.chainOccurrences?.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
  }
  return warning;
}
