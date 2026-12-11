import { describeSchema } from '../../../../blueprintInput';
import { FormWarningCode } from '@/schema-form/errors';
import { captureControlledPropertyBaseline, indexFieldNodeWarning } from '../../../../../record';
import type { FieldNodeRecord, MisfitRecord, Publication } from '../../../../../record';
import type { FormEngine } from '../../../../types/engineContract/formEngine';
import type { MisfitNotice } from '../../../../types/engineContract/operationOutcome';
import type { FieldNodeWriteKind } from '../../../../../types/value';
import type { PublishedLifetimes } from '../../../types/publishedLifetimes';
import type { RecordBinding } from '../../../types/recordBinding';
import { receivedType } from '../../warnings/receivedType';

/**
 * Publish misfit state and warnings (definition table R21, M:128, 144): every published lifetime's misfit mark is kept
 * in the runtime's misfit paths, a delivered record whose mark flips records its controlled-property baseline and
 * changes; each notice becomes one MISFIT warning, in notice order, its origin `write` named by the call's kind.
 * @param binding - The root's binding.
 * @param published - The records and readings this outcome installed, in the order they were installed.
 * @param engine - The engine; its readings at the outcome's boundary.
 * @param notices - The outcome's misfit notices.
 * @param kind - The call's write kind, the origin of a `write` notice.
 * @param delivery - The publication being assembled.
 * @returns The warnings, in notice order.
 */
export function publishMisfitStates<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, published: PublishedLifetimes<Self>, engine: FormEngine, notices: readonly MisfitNotice[], kind: FieldNodeWriteKind, delivery: Publication<Self>): MisfitRecord[] {
  const runtime = delivery.root.runtime;
  for (let index = 0; index < published.nodes.length; index++) {
    const node = published.nodes[index];
    const misfit = published.readings[index].isMisfit === true;
    const wasMisfit = runtime.misfitPaths.has(node.path);
    if (node.__isDeliveryInitialized__ && misfit !== wasMisfit) {
      captureControlledPropertyBaseline(node, wasMisfit);
      delivery.changedNodes.add(node);
    }
    if (misfit) runtime.misfitPaths.add(node.path);
    else runtime.misfitPaths.delete(node.path);
  }
  const commit = runtime.commitNumber ?? 0;
  return notices.flatMap(({ ref, origin }) => {
    const node = binding.records.get(ref);
    const reading = engine.read(ref);
    if (!node || !reading || node.schemaType === undefined) return [];
    const declared = describeSchema(reading).schema;
    const effective = typeof declared === 'object' && declared.type === reading.kinds[0] ? reading.kinds[0] : reading.kinds;
    const warning: MisfitRecord = { level: 'warning', code: FormWarningCode.Misfit, path: node.path,
      expected: { schemaType: node.schemaType, isNullable: node.isNullable, effective }, received: receivedType(node.source),
      reason: 'unconvertible', source: origin === 'write' ? kind : origin };
    if (runtime.errorReporter?.hasConsumer()) {
      const record = { level: 'warning', code: FormWarningCode.Misfit, path: node.path, message: `Value does not fit the schema type at ${node.path} (commit ${commit})`,
        details: { path: node.path, expected: warning.expected, received: warning.received, reason: warning.reason, source: warning.source } } as const;
      indexFieldNodeWarning(runtime, JSON.stringify([FormWarningCode.Misfit, node.path, commit]), node.path, record);
      runtime.chainOccurrences?.push({ kind: 'record', record });
    }
    return [warning];
  });
}
