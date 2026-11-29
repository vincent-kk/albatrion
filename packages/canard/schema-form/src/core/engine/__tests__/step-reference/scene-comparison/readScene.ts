import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BoundaryScene,
  SceneMode,
} from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { isRecord } from '../isRecord';
import { step } from '../step';
import type { Result, Schema, Settlement, Switches } from '../types';
import { freshSource } from './freshSource';
import { observeScene } from './observeScene';
import { sceneOperation } from './sceneOperation';

/**
 * Play one scene mode using the reference's state boundary.
 * @param scene - Shared input and declared observations.
 * @param mode - Sequential, committed batch, or fixture-style fresh load.
 * @param schema - Compilable scene schema with its callback log connected.
 * @param log - Values explicitly logged by scene callbacks.
 * @param switches - Reference policy override for this comparison.
 * @returns Supported observations and unsupported observation labels.
 */
export function readScene(
  scene: BoundaryScene,
  mode: SceneMode,
  schema: Schema,
  log: unknown[],
  switches: Switches,
): { readings: Record<string, unknown>; unanswered: string[] } {
  const readings: Record<string, unknown> = {};
  const unanswered: string[] = [];
  const thrown: string[] = [];
  const reports: string[] = [];
  const schemaForReference = withExplicitTypeRestatements(schema);
  const updaterInputs: unknown[] = [];
  const warnings: NonNullable<Result['warnings']> = [];
  if (
    scene.steps.some((next) => 'validate' in next || 'close' in next) &&
    scene.steps.every(
      (next) => 'validate' in next || 'close' in next || 'note' in next,
    )
  )
    throw new OutsideReferenceError(
      'scene: only validation or delivery control',
    );
  let result = step(
    schemaForReference,
    undefined,
    { kind: 'load', value: scene.load, context: scene.context },
    switches,
  );
  let lastError: Result['error'] = result.error;
  if (lastError) thrown.push('load ' + lastError.kind);
  collectReports('load');
  log.length = 0;
  const held = new Map(
    Object.entries(scene.hold ?? {}).map(([name, path]) => {
      const reading = result.readings.get(path);
      return [name, reading?.isLive ? reading.instance : undefined];
    }),
  );
  const close = scene.steps.findIndex((next) => 'close' in next);
  const end = close < 0 ? scene.steps.length : close;
  const start = scene.steps.findIndex((next) => !('note' in next));
  const batchErrors: NonNullable<Result['error']>[] = [];
  const batchFailures: NonNullable<Result['failures']> = [];
  const pending: Settlement[] = [];
  const batchMode = switches.batchMode ?? 'fold';

  /**
   * Apply one caller action and retain budget failures at their public boundary.
   * @param operation - Translated caller operation.
   * @param where - Step index, or undefined while the batch edge is deferred.
   */
  function apply(operation: Settlement, where: string | undefined): void {
    if (where === undefined && batchMode === 'composed') {
      pending.push(operation);
      return;
    }
    result = step(schemaForReference, result.state, operation, switches);
    if (where === undefined) {
      batchFailures.push(...(result.failures ?? []));
      if (result.error) batchErrors.push(result.error);
      warnings.push(...(result.warnings ?? []));
    } else {
      collectReports(where);
      deliverWarnings(result.warnings);
      if (result.error) {
        lastError = result.error;
        thrown.push(where + ' ' + result.error.kind);
      }
    }
  }

  /**
   * Report settlement errors when the scene closes its batch.
   */
  function closeBatch(): void {
    if (batchMode === 'composed' && pending.length) {
      result = step(
        schemaForReference,
        result.state,
        { kind: 'batch', writes: pending, batchMode },
        switches,
      );
      if (result.error) batchErrors.push(result.error);
      batchFailures.push(...(result.failures ?? []));
      warnings.push(...(result.warnings ?? []));
    }
    collectReports('batch', batchFailures);
    deliverWarnings(warnings);
    for (const error of batchErrors) {
      lastError = error;
      thrown.push('batch ' + error.kind);
    }
  }

  /**
   * Record warning codes produced by calls in the current edge.
   * @param delivered - Reference diagnostics with engine-equivalent warning names.
   */
  function deliverWarnings(delivered: Result['warnings']): void {
    for (const warning of delivered ?? [])
      if (warning === 'detached-write')
        reports.push(`warning ${FormWarningCode.DetachedNodeWrite} write`);
  }

  for (const [index, next] of scene.steps.entries()) {
    if ('close' in next) {
      if (mode === 'batch' && index === end) closeBatch();
    } else if ('note' in next) {
      if (mode !== 'fresh')
        observeScene(
          scene.probes,
          next.note + ': ',
          { result, held, log, thrown, lastError, updaterInputs, reports },
          { readings, unanswered },
        );
    } else if (!('validate' in next)) {
      const operation = sceneOperation(next, held, updaterInputs);
      const isBatched = mode === 'batch' && index >= start && index < end;
      apply(operation, isBatched ? undefined : String(index));
    }
  }
  if (mode === 'batch' && end === scene.steps.length) closeBatch();
  if (mode === 'fresh') {
    result = step(
      schemaForReference,
      undefined,
      {
        kind: 'load',
        value: freshSource(schemaForReference, result),
        context: scene.context,
      },
      switches,
    );
    thrown.length = 0;
    reports.length = 0;
    lastError = result.error;
    if (result.error) thrown.push('fresh ' + result.error.kind);
    collectReports('fresh');
  }
  observeScene(
    scene.probes,
    '',
    {
      result,
      held,
      log,
      thrown,
      lastError,
      updaterInputs,
      reports,
      fresh: mode === 'fresh',
    },
    { readings, unanswered },
  );
  if (!hasOwnProperty(readings, 'thrown')) readings.thrown = thrown;
  return { readings, unanswered };

  /**
   * Observe declaration failures after the operation's state is readable.
   * @param where - Fixture origin attached to this edge.
   */
  function collectReports(where: string, failures = result.failures ?? []): void {
    if (failures.length === 0) return;
    thrown.push(
      where +
        ' ' +
        (failures.length === 1
          ? FormErrorCode.ExpressionThrew
          : FormErrorCode.MultipleErrors),
    );
    for (const _ of failures)
      reports.push('error ' + FormErrorCode.ExpressionThrew + ' ' + where);
  }
}

/**
 * Express catalogue fixtures' type-only fragments as unconditional gates.
 * @param schema - Authored root schema being compared.
 * @returns Equivalent declaration order using the supported reference syntax.
 */
function withExplicitTypeRestatements(schema: Schema): Schema {
  if (!Array.isArray(schema.allOf)) return schema;
  const properties = schema.properties;
  if (!isRecord(properties)) return schema;
  const allOf = schema.allOf.map((fragment: unknown) => {
    if (
      !isRecord(fragment) ||
      Object.keys(fragment).length !== 1 ||
      !isRecord(fragment.properties)
    )
      return fragment;
    const isTypeRestatement = Object.entries(fragment.properties).every(
      ([key, patch]) => {
        const original = properties[key];
        return (
          isRecord(original) &&
          isRecord(patch) &&
          Object.keys(patch).length === 1 &&
          typeof patch.type === 'string' &&
          original.type === patch.type
        );
      },
    );
    return isTypeRestatement
      ? { controls: { active: true }, ...fragment }
      : fragment;
  });
  return { ...schema, allOf };
}
