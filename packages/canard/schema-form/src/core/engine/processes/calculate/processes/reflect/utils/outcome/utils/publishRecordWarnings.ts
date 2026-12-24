import type { FieldNodeRecord, MisfitRecord, Publication } from '../../../../../../../structures/record';
import type { FieldNodeWriteKind } from '../../../../../../../foundations/types/value';
import type { Calculator, OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { MisfitNotice } from '../../../../../structures/contract/types/operationOutcome';
import type { PublishedLifetimes } from '../../../types/publishedLifetimes';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';
import { createMisfitWarning } from './publishRecordWarnings/createMisfitWarning';
import { reportSelectedBranches } from './publishRecordWarnings/reportSelectedBranches';
import { queueNonJsonWarning } from './publishRecordWarnings/queueNonJsonWarning';

/**
 * Publish the warnings of the records this outcome installed, one pass per record in installation order, as the product
 * does per candidate (`publishMisfitReadings.ts:62-145`): a record's MISFIT warnings (from its notices), then its
 * NON_JSON_WHOLE_VALUE warning. A notice whose lifetime installed no reading gives its warning after the pass, in notice
 * order.
 * @param binding - The root's binding.
 * @param published - The records and readings this outcome installed, in the order they were installed.
 * @param engine - The engine; its readings at the outcome's boundary.
 * @param notices - The outcome's misfit notices.
 * @param kind - The call's write kind, the origin of a `write` notice.
 * @param delivery - The publication being assembled.
 * @returns The MISFIT warnings, in the order they were published.
 */
export function publishRecordWarnings<Self extends FieldNodeRecord<Self>>(binding: RecordBinding<Self>, published: PublishedLifetimes<Self>, engine: Calculator,
  notices: readonly MisfitNotice[], kind: FieldNodeWriteKind, delivery: Publication<Self>): MisfitRecord[] {
  const runtime = delivery.root.runtime;
  let pending: Map<OccurrenceRef, MisfitNotice[]> | undefined;
  for (const notice of notices) {
    const same = (pending ??= new Map()).get(notice.ref);
    if (same) same.push(notice);
    else pending.set(notice.ref, [notice]);
  }
  const warnings: MisfitRecord[] = [];
  for (let index = 0; index < published.nodes.length; index++) {
    const node = published.nodes[index];
    const ref = pending?.size ? binding.refs.get(node) : undefined;
    const own = ref === undefined ? undefined : pending?.get(ref);
    if (own) {
      pending!.delete(ref!);
      for (const notice of own) pushWarning(warnings, createMisfitWarning(notice, binding, engine, kind, runtime));
    }
    queueNonJsonWarning(node, published.readings[index], delivery);
    const groups = published.readings[index].activeGatedBranches;
    if (groups) reportSelectedBranches(node, groups, delivery);
  }
  if (pending)
    for (const notice of [...pending.values()].flat()) pushWarning(warnings, createMisfitWarning(notice, binding, engine, kind, runtime));
  return warnings;
}

/** Keep a created warning. */
function pushWarning(warnings: MisfitRecord[], warning: MisfitRecord | undefined): void {
  if (warning) warnings.push(warning);
}
