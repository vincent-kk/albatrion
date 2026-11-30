import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Fn, Optional } from '@aileron/declare';

import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import { FormWarningCode } from '../../../../../../errors';
import type { FieldNodeRecord, MisfitRecord } from '../../../../record';
import { indexFieldNodeWarning } from '../../../../record';
import { PathKeyedMap } from '../../../../utils/pathIndex/PathKeyedMap';
import type { Publication } from '../../../../record';
import { collectMisfitCandidates } from '../warnings/collectMisfitCandidates';
import { collectNonJsonPaths } from '../warnings/collectNonJsonPaths';
import { conversionCandidates } from '../warnings/conversionCandidates';
import { isMisfit } from '../warnings/isMisfit';
import { isInPublishedLoad } from './isInPublishedLoad';
import { readEffectiveType } from '../warnings/readEffectiveType';
import { receivedType } from '../warnings/receivedType';
import type { AutomaticWriteKind } from '../../../types/operation';
import type { FieldReading } from '../../../types/solvedState';
import { isDefaultFill } from '../warnings/isDefaultFill';

/**
 * Publish current misfit readings while retaining any warnings on the open chain
 * and the records that earlier members of the open batch lit.
 * @param context - Public records affected by the completed member.
 * @param readings - Published reading of each live record, the source of its effective types.
 * @param writtenPaths - Source addresses applied by this member's committed writes.
 * @param automaticWrites - Addresses the member's reactions wrote with the writing reaction; a default's names a `fill`.
 */
export function publishMisfitReadings<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  readings: ReadonlyMap<Self, FieldReading>,
  writtenPaths: ReadonlySet<string> | undefined,
  automaticWrites: ReadonlyMap<string, AutomaticWriteKind> | undefined,
): void {
  const runtime = context.root.runtime;
  const development = process.env.NODE_ENV !== 'production';
  const commit = runtime.commitNumber ?? 0;
  let warnings: Optional<MisfitRecord[]>;
  let warningTasks: Optional<Map<Self, Fn>>;
  const candidates = collectMisfitCandidates(context, writtenPaths);
  for (const node of candidates) {
    if (node.isDetached) continue;
    const schemaType = node.schemaType;
    const reading = readings.get(node);
    const effective = reading && readEffectiveType(reading);
    // Only a virtual node lacks a JSON type, and it never misfits.
    if (schemaType === undefined || effective === undefined || !reading)
      continue;
    // A value this member wrote is judged as interpreted and an empty item as empty; a held value is judged as stored,
    // through the selected layout's stored part at a split address, since a narrowing reinterprets only the reading.
    const wasWritten = writtenPaths?.has(node.path) === true;
    const judged =
      wasWritten ||
      (node.behavior.strategy === 'terminal' && node.source === null)
        ? node.__value__
        : reading.hasSplitLayout === true
          ? reading.layoutSource
          : node.source;
    const misfit = isMisfit(judged, effective, node.isNullable);
    const isReloaded = isInPublishedLoad(context, node.path);
    const wasOn = !isReloaded && runtime.misfitPaths.has(node.path);
    if (misfit) runtime.misfitPaths.add(node.path);
    else runtime.misfitPaths.delete(node.path);
    if (
      !(misfit && !wasOn) &&
      !(
        development &&
        node.behavior.strategy === 'terminal' &&
        node.source !== null &&
        typeof node.source === 'object' &&
        context.changedSource.has(node.path)
      )
    )
      continue;
    warningTasks ??= new Map();
    warningTasks.set(node, () => {
      if (misfit && !wasOn) {
        const candidates = conversionCandidates(node, effective);
        const ambiguous = candidates.length > 1;
        const warning: MisfitRecord = {
          level: 'warning',
          code: FormWarningCode.Misfit,
          path: node.path,
          expected: {
            schemaType,
            isNullable: node.isNullable,
            effective,
          },
          received: receivedType(node.source),
          reason: ambiguous ? 'ambiguous' : 'unconvertible',
          ...(ambiguous ? { candidates } : {}),
          source: wasWritten && isDefaultFill(node.path, automaticWrites)
            ? 'fill'
            : isReloaded
              ? 'load'
              : wasWritten
                ? context.kind
                : 'gate',
        };
        if (!warnings) warnings = [];
        warnings.push(warning);
        if (runtime.errorReporter?.hasConsumer()) {
          const code = FormWarningCode.Misfit;
          const record = {
            level: 'warning',
            code,
            path: node.path,
            message:
              'Value does not fit the schema type at ' +
              node.path +
              ' (commit ' +
              commit +
              ')',
            details: {
              path: node.path,
              expected: warning.expected,
              received: warning.received,
              reason: warning.reason,
              ...(warning.candidates ? { candidates: warning.candidates } : {}),
              source: warning.source,
            },
          } as const;
          indexFieldNodeWarning(
            runtime,
            JSON.stringify([code, node.path, commit]),
            node.path,
            record,
          );
          runtime.chainOccurrences?.push({ kind: 'record', record });
        }
      }
      if (
        development &&
        node.behavior.strategy === 'terminal' &&
        node.source !== null &&
        typeof node.source === 'object' &&
        context.changedSource.has(node.path)
      ) {
        const innerPaths = collectNonJsonPaths(node.source, node.path);
        if (innerPaths.length) {
          const code = FormWarningCode.NonJsonWholeValue;
          const key = JSON.stringify([code, node.path]);
          if (!runtime.warningKeys?.has(key)) {
            (runtime.warningKeys ??= new Set()).add(key);
            const record = {
              level: 'warning',
              code,
              path: node.path,
              message: `Whole value at ${node.path} contains non-JSON data`,
              details: { path: node.path, innerPaths },
            } as const;
            indexFieldNodeWarning(runtime, key, node.path, record);
            runtime.chainOccurrences?.push({ kind: 'record', record });
          }
        }
      }
    });
  }
  if (warningTasks)
    for (const node of candidates) warningTasks.get(node)?.();
  const earlierMembers =
    runtime.batchDepth && runtime.pendingPublication
      ? (runtime.misfitRecords ?? EMPTY_ARRAY)
      : EMPTY_ARRAY;
  runtime.misfitRecords = warnings
    ? Object.freeze([...earlierMembers, ...warnings])
    : earlierMembers;
  const misfitsMemo =
    runtime.misfitsMemo ??
    new PathKeyedMap<{ commit: number; paths: readonly string[] }>('path');
  const built = runtime.misfitsMemoBuild;
  if (
    built?.memo !== misfitsMemo ||
    built.mutationCount !== runtime.misfitPaths.mutationCount ||
    built.size !== misfitsMemo.size
  ) {
    if (runtime.misfitPaths.size === 0) {
      const empty = misfitsMemo.get($.Root);
      if (misfitsMemo.size === 1 && empty?.paths.length === 0)
        empty.commit = commit;
      else {
        misfitsMemo.clear();
        misfitsMemo.set($.Root, { commit, paths: EMPTY_ARRAY });
      }
    } else {
      misfitsMemo.clear();
      const allPaths = [...runtime.misfitPaths].sort();
      misfitsMemo.set($.Root, { commit, paths: Object.freeze(allPaths) });
      const byAncestor = new Map<string, string[]>();
      for (let index = 0; index < allPaths.length; index++) {
        const path = allPaths[index];
        let ancestor = path;
        while (ancestor) {
          let paths = byAncestor.get(ancestor);
          if (!paths) {
            paths = [];
            byAncestor.set(ancestor, paths);
          }
          paths.push(path);
          ancestor = resolvePointer(ancestor, $.Parent);
        }
      }
      for (const [ancestor, paths] of byAncestor)
        misfitsMemo.set(ancestor, { commit, paths: Object.freeze(paths) });
    }
    runtime.misfitsMemoBuild = {
      memo: misfitsMemo,
      size: misfitsMemo.size,
      mutationCount: runtime.misfitPaths.mutationCount,
    };
  }
  runtime.misfitsMemo = misfitsMemo;
}
