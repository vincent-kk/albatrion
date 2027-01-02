import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BoundaryScene,
  SceneMode,
} from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { isRecord } from '../isRecord';
import { stepWithReports } from '../stepWithReports';
import type { MemberReport, Result, Schema, Settlement, Switches } from '../types';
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
  const pendingReports: MemberReport[] = [];
  if (
    scene.steps.some((next) => 'validate' in next || 'close' in next) &&
    scene.steps.every(
      (next) => 'validate' in next || 'close' in next || 'note' in next,
    )
  )
    throw new OutsideReferenceError(
      'scene: only validation or delivery control',
    );
  const loaded = stepWithReports(
    schemaForReference,
    undefined,
    { kind: 'load', value: scene.load, context: scene.context },
    switches,
  );
  let result = loaded.result;
  let lastError: Result['error'] = result.error;
  if (lastError) recordBudget('load', lastError);
  collectThrownDeclarations('load');
  deliverReports('load', loaded.reports);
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

  /**
   * Apply one caller action and retain budget failures at their public boundary.
   * @param operation - Translated caller operation.
   * @param where - Step index, or undefined while the batch edge is deferred.
   */
  function apply(operation: Settlement, where: string | undefined): void {
    const member = stepWithReports(schemaForReference, result.state, operation, switches);
    result = member.result;
    if (where === undefined) {
      batchFailures.push(...(result.failures ?? []));
      if (result.error) batchErrors.push(result.error);
      pendingReports.push(...member.reports);
    } else {
      collectThrownDeclarations(where);
      deliverReports(where, member.reports);
      if (result.error) {
        lastError = result.error;
        recordBudget(where, result.error);
      }
    }
  }

  /**
   * Report settlement errors when the scene closes its batch.
   */
  function closeBatch(): void {
    collectThrownDeclarations('batch', batchFailures);
    deliverReports('batch', pendingReports);
    for (const error of batchErrors) {
      lastError = error;
      recordBudget('batch', error);
    }
  }

  /**
   * Emit the member's diagnostics in the order provided by the interpreter.
   * @param where - Fixture origin attached to this edge.
   * @param delivered - Diagnostics for this member or concatenated batch.
   */
  function deliverReports(where: string, delivered: readonly MemberReport[]): void {
    for (const report of delivered) {
      if (report.kind === 'warning')
        reports.push(`warning ${FormWarningCode.DetachedNodeWrite} write`);
      else if (report.kind === 'settlement')
        reports.push(`error ${FormErrorCode.BudgetExceeded} ${where}`);
      else
        reports.push(
          `error ${'code' in report.failure ? report.failure.code : FormErrorCode.ExpressionThrew} ${where}`,
        );
    }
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
    const fresh = stepWithReports(
      schemaForReference,
      undefined,
      {
        kind: 'load',
        value: freshSource(schemaForReference, result),
        context: scene.context,
      },
      switches,
    );
    result = fresh.result;
    thrown.length = 0;
    reports.length = 0;
    lastError = result.error;
    if (result.error) recordBudget('fresh', result.error);
    collectThrownDeclarations('fresh');
    deliverReports('fresh', fresh.reports);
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
   * Record a budget failure on the fixture's throwable channel.
   * @param where - Fixture origin attached to this edge.
   * @param error - Reference budget diagnostic reported by this operation.
   */
  function recordBudget(
    where: string,
    error: NonNullable<Result['error']>,
  ): void {
    thrown.push(`${where} ${error.kind}`);
  }

  /**
   * Observe declaration failures after the operation's state is readable.
   * @param where - Fixture origin attached to this edge.
   */
  function collectThrownDeclarations(
    where: string,
    failures = result.failures ?? [],
  ): void {
    if (failures.length === 0) return;
    const codes = failures.map((failure) =>
      'code' in failure ? failure.code : FormErrorCode.ExpressionThrew,
    );
    thrown.push(
      where +
        ' ' +
        (codes.length === 1 ? codes[0] : FormErrorCode.MultipleErrors),
    );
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
