import { expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import { stepOperation } from '../../../__tests__/differential-probe/reference/stepOperation';
import type { ProbeOperation } from '../../../__tests__/differential-probe/types';
import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import type { State } from '../../../__tests__/step-reference/types';
import { expectReferenceState } from './reference/expectReferenceState';
import { prepareReferenceLoad } from './reference/prepareReferenceLoad';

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
    const loaded = prepareReferenceLoad(form.schema, first, provider);
    for (const [index, operation] of [first, ...operations].entries()) {
      const { result } = stepOperation(form, state, operation, saved, {});
      state = result.state;
      saved = result.readings.get('')?.output;
      try {
        expectReferenceState(
          form.schema,
          index === 0 ? loaded : state,
          `probe ${form.name} operation ${index}`,
          provider,
          index === 0,
        );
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
