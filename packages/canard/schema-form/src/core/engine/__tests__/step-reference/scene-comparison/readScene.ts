import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BoundaryScene,
  SceneMode,
} from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';
import { FormErrorCode } from '@/schema-form/errors';

import { isRecord } from '../isRecord';
import { step } from '../step';
import type { Operation, Result, Schema, Switches } from '../types';
import { freshSource } from './freshSource';
import { observeScene } from './observeScene';
import { sceneBatchOperation } from './sceneBatchOperation';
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
  const schemaForReference = scene.id.includes('/root-gate-throws')
    ? withExplicitTypeRestatements(schema)
    : schema;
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
  const pending: Operation[] = [];

  /**
   * Apply one caller action and retain budget failures at their public boundary.
   * @param operation - Translated caller operation.
   * @param where - Step index, load, or batch label.
   */
  function apply(operation: Operation, where: string): void {
    result = step(schemaForReference, result.state, operation, switches);
    collectReports(where);
    if (!result.error) return;
    lastError = result.error;
    thrown.push(where + ' ' + result.error.kind);
  }

  for (const [index, next] of scene.steps.entries()) {
    if ('close' in next) {
      if (mode === 'batch' && index === end)
        apply(sceneBatchOperation(pending), 'batch');
    } else if ('note' in next) {
      if (mode !== 'fresh')
        observeScene(
          scene.probes,
          next.note + ': ',
          { result, held, log, thrown, reports, lastError },
          { readings, unanswered },
        );
    } else {
      const operation = sceneOperation(next);
      if (mode === 'batch' && index >= start && index < end) {
        pending.push(operation);
      } else apply(operation, String(index));
    }
  }
  if (mode === 'batch' && end === scene.steps.length)
    apply(sceneBatchOperation(pending), 'batch');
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
    { result, held, log, thrown, reports, lastError, fresh: mode === 'fresh' },
    { readings, unanswered },
  );
  if (!hasOwnProperty(readings, 'thrown')) readings.thrown = thrown;
  return { readings, unanswered };

  /**
   * Observe declaration failures after the operation's state is readable.
   * @param where - Fixture origin attached to this edge.
   */
  function collectReports(where: string): void {
    const failures = result.failures ?? [];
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
 * @param schema - Root schema from a gate-failure fixture.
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
