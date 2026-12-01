import { expect, it } from 'vitest';

import { clone } from '@winglet/common-utils/object';

import { classifyReload } from './claims/classifyReload';
import { orderCauses } from './claims/orderCauses';
import { outputDifferences } from './claims/outputDifferences';
import { permuteSchema } from './claims/permuteSchema';
import { reaches } from './claims/reaches';
import { traceInfluences } from './claims/traceInfluences';
import { compileSchema } from './compileSchema';
import {
  generateRejectedSourceForm,
  rejectedSourceSeeds,
} from './fixtures/generateRejectedSourceForm';
import { readInput } from './readInput';
import { readScheduledOperation } from './readScheduledOperation';
import { step } from './step';
import type { TraceEvent } from './traceTypes';
import type { Operation, Result } from './types';

/** Number of divergent boundaries for each ready-default tie that reaches the receipt. */
const receiptBoundaries = new Map([
  [6, 10],
  [7, 10],
  [24, 13],
  [26, 10],
  [30, 13],
  [31, 10],
  [49, 10],
  [50, 13],
  [51, 10],
  [53, 10],
  [55, 10],
  [72, 10],
  [74, 10],
  [75, 10],
  [78, 10],
]);

it.each(rejectedSourceSeeds.filter((seed) => seed % 8 === 0))(
  'classifies reloads and declaration order and replays state for seeds beginning at %i',
  (start) => {
    for (const seed of rejectedSourceSeeds.slice(start, start + 8)) {
      const { schema, data, operations } = generateRejectedSourceForm(seed);
      const template = compileSchema(schema);
      const reordered = permuteSchema(schema, seed + 101);
      const history: TraceEvent[] = [];
      const orderDifferences = new Map<
        string,
        { firstOperation: number; causes: readonly string[]; count: number }
      >();
      let original: Result | undefined;
      let alternate: Result | undefined;
      const actions = [{ kind: 'load', value: data } as const, ...operations];

      for (const [index, action] of actions.entries()) {
        const label = 'seed ' + seed + ', operation ' + index;
        const saved = original?.readings.get('')?.output;
        const operation: Operation =
          'kind' in action && action.kind === 'reload-output'
            ? { kind: 'load', value: saved }
            : action;
        const prior = original?.state;
        original = step(schema, prior, operation, {}, 0, (event) =>
          history.push(event),
        );
        expect.soft(original.error, label + ' settles').toBeUndefined();
        expect
          .soft(original.failures ?? [], label + ' declarations')
          .toEqual([]);
        const baseline = readScheduledOperation(
          schema,
          prior,
          operation,
          {},
          0,
        );
        for (const schedule of [2, 28, 101]) {
          const scheduled = readScheduledOperation(
            schema,
            prior,
            operation,
            {},
            schedule,
          );
          expect
            .soft(scheduled.result, label + ', schedule ' + schedule)
            .toEqual(baseline.result);
          expect
            .soft(
              scheduled.layerMultisets,
              label + ', layers at schedule ' + schedule,
            )
            .toEqual(baseline.layerMultisets);
          expect
            .soft(
              scheduled.defaultPaths,
              label + ', defaults at schedule ' + schedule,
            )
            .toEqual(baseline.defaultPaths);
        }
        const replay = step({ ...schema }, clone(prior), clone(operation));
        expect.soft(replay, label + ' state replay').toEqual(original);

        const alternateOperation =
          'kind' in action && action.kind === 'reload-output'
            ? {
                kind: 'load' as const,
                value: alternate?.readings.get('')?.output,
              }
            : operation;
        alternate = step(
          reordered,
          alternate?.state,
          alternateOperation,
          {},
          0,
          (event) => history.push(event),
        );
        expect
          .soft(alternate.error, label + ' reordered settlement')
          .toBeUndefined();
        const differences = outputDifferences(
          original.readings.get('')?.output,
          alternate.readings.get('')?.output,
        );
        if (differences.length) {
          const causes = orderCauses(history);
          const edges = traceInfluences(history);
          for (const { path } of differences) {
            const earlier = orderDifferences.get(path);
            if (earlier) earlier.count++;
            else
              orderDifferences.set(path, {
                firstOperation: index,
                causes: [
                  ...new Set(
                    causes
                      .filter((cause) => reaches(cause.path, path, edges))
                      .map(({ cause }) => cause),
                  ),
                ],
                count: 1,
              });
          }
          expect
            .soft(
              differences.filter(
                ({ path }) =>
                  !causes.some((cause) => reaches(cause.path, path, edges)),
              ),
              label + ' declaration order',
            )
            .toEqual([]);
        }

        const reloadTrace: TraceEvent[] = [];
        const reload = step(
          schema,
          undefined,
          { kind: 'load', value: original.readings.get('')?.output },
          {},
          0,
          (event) => reloadTrace.push(event),
        );
        expect.soft(reload.error, label + ' fresh load').toBeUndefined();
        const { source, fresh } = classifyReload(
          schema,
          template,
          original,
          reload,
          reloadTrace,
        );
        expect
          .soft(
            source.filter(({ path, original: submitted }) => {
              const reading =
                reload.readings.get(path) ?? original?.readings.get(path);
              return (
                !reading || readInput(submitted, reading.types) !== undefined
              );
            }),
            label + ' accepted reload sources',
          )
          .toEqual([]);
        expect
          .soft(
            fresh.filter(({ causes }) => causes.length === 0),
            label + ' unexplained reload',
          )
          .toEqual([]);
      }
      const receiptCount = receiptBoundaries.get(seed);
      expect
        .soft([...orderDifferences], 'order differences for seed ' + seed)
        .toEqual(
          receiptCount === undefined
            ? []
            : [
                [
                  '/receipt',
                  {
                    firstOperation: 0,
                    causes: ['default selection'],
                    count: receiptCount,
                  },
                ],
              ],
        );
    }
  },
);

it('covers declarations without inferred kinds in the reference', () => {
  for (const field of [{}, { title: 'Metadata only' }, { enum: ['word', 7] }]) {
    const schema = { type: 'object', properties: { focus: field } };
    const result = step(schema, undefined, {
      kind: 'load',
      value: { focus: 'word' },
    });
    expect(result.error).toBeUndefined();
    expect(result.readings.get('/focus')?.value).toBe('word');
  }
});
