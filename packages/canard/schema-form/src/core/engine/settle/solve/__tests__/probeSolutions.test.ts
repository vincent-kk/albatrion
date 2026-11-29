import { expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import { referenceAction } from '../../../__tests__/differential-probe/reference/referenceAction';
import type { ProbeOperation } from '../../../__tests__/differential-probe/types';
import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import type { State } from '../../../__tests__/step-reference/types';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it('compares the first three raw states on every supported multi-write probe form', () => {
  const provider = ajvConditionProvider();
  const tested: string[] = [];
  const mismatches: string[] = [];
  for (const form of generateCorpus(false)) {
    const operations = form.operations?.slice(0, 2);
    if (!operations || operations.length < 2 || form.bindEngine) continue;
    let state: State | undefined;
    let saved: unknown;
    const first = {
      kind: 'load',
      value: form.data,
      context: form.context,
    } satisfies ProbeOperation;
    for (const [index, operation] of [first, ...operations].entries()) {
      const referenceOperation =
        'kind' in operation && operation.kind === 'batch'
          ? {
              kind: 'batch' as const,
              writes: operation.writes.map(referenceAction),
            }
          : referenceAction(
              'kind' in operation && operation.kind === 'reload-output'
                ? { kind: 'load', value: saved }
                : operation,
            );
      try {
        const result = recordFirstReferenceSolves(
          () =>
            step(form.schema, state, referenceOperation, {
              conditionProvider: provider,
            }),
          (incoming, facts) =>
            expectReferenceState(
              form.schema,
              incoming,
              facts,
              `probe ${form.name} operation ${index}`,
              provider,
            ),
        );
        state = result.state;
        saved = result.readings.get('')?.output;
      } catch (error) {
        mismatches.push(`${form.name} operation ${index}: ${String(error)}`);
        break;
      }
    }
    tested.push(form.name);
  }
  expect(tested.length).toBeGreaterThan(0);
  expect(mismatches).toEqual([]);
});
